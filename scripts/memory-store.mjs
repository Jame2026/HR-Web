#!/usr/bin/env node
// SQLite memory store for the project memory skill.
// SQLite is authoritative; memory.md is a generated export.
// Requires Node 24+ (node:sqlite). No external dependencies.

import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(scriptDirectory, '..');
const memoryDirectory = resolve(projectRoot, '.agents/skills/memory');
const defaultDbPath = resolve(memoryDirectory, 'memory.db');
const defaultMarkdownPath = resolve(memoryDirectory, 'memory.md');

const SCHEMA = `
CREATE TABLE meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE sections (
  id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  position INTEGER NOT NULL,
  preamble TEXT NOT NULL DEFAULT ''
);

CREATE TABLE entries (
  id INTEGER PRIMARY KEY,
  section_id INTEGER NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  position INTEGER NOT NULL,
  entry_date TEXT,
  body TEXT NOT NULL DEFAULT '',
  UNIQUE (section_id, slug)
);

CREATE INDEX entries_section_position ON entries(section_id, position);
CREATE INDEX entries_date ON entries(entry_date);

CREATE VIRTUAL TABLE entries_fts USING fts5(
  title,
  body,
  content = 'entries',
  content_rowid = 'id',
  tokenize = 'unicode61'
);

CREATE TRIGGER entries_after_insert AFTER INSERT ON entries BEGIN
  INSERT INTO entries_fts(rowid, title, body) VALUES (new.id, new.title, new.body);
END;

CREATE TRIGGER entries_after_delete AFTER DELETE ON entries BEGIN
  INSERT INTO entries_fts(entries_fts, rowid, title, body) VALUES ('delete', old.id, old.title, old.body);
END;

CREATE TRIGGER entries_after_update AFTER UPDATE ON entries BEGIN
  INSERT INTO entries_fts(entries_fts, rowid, title, body) VALUES ('delete', old.id, old.title, old.body);
  INSERT INTO entries_fts(rowid, title, body) VALUES (new.id, new.title, new.body);
END;
`;

const ENTRY_DATE = /^(\d{4}-\d{2}-\d{2}):\s+/;
const FENCE = /^\s*(?:`{3,}|~{3,})/;
const HEADING = /^(#{1,6})\s+(.*)$/;

function trimBlankLines(lines) {
  let start = 0;
  let end = lines.length;
  while (start < end && lines[start].trim() === '') start += 1;
  while (end > start && lines[end - 1].trim() === '') end -= 1;
  return lines.slice(start, end);
}

function slugify(value) {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'section';
}

function uniqueSlug(base, taken) {
  if (!taken.has(base)) return base;
  let suffix = 2;
  while (taken.has(`${base}-${suffix}`)) suffix += 1;
  return `${base}-${suffix}`;
}

export function parseMarkdown(text) {
  const lines = text.split(/\r?\n/);
  const doc = { title: '', preamble: '', sections: [] };
  const preambleLines = [];
  let inFence = false;
  let section = null;
  let entry = null;

  const targetLines = () => {
    if (entry) return entry.bodyLines;
    if (section) return section.preambleLines;
    return preambleLines;
  };

  for (const line of lines) {
    if (FENCE.test(line)) {
      inFence = !inFence;
      targetLines().push(line);
      continue;
    }
    const heading = inFence ? null : HEADING.exec(line);
    if (heading) {
      const level = heading[1].length;
      const title = heading[2].trim();
      if (level === 1) {
        if (!doc.title) doc.title = title;
        else targetLines().push(line);
        continue;
      }
      if (level === 2) {
        entry = null;
        section = { title, preambleLines: [], entries: [] };
        doc.sections.push(section);
        continue;
      }
      if (level === 3) {
        if (!section) {
          section = { title: 'Unfiled', preambleLines: [], entries: [] };
          doc.sections.push(section);
        }
        entry = { title, bodyLines: [] };
        section.entries.push(entry);
        continue;
      }
    }
    targetLines().push(line);
  }

  doc.preamble = trimBlankLines(preambleLines).join('\n');
  for (const current of doc.sections) {
    current.preamble = trimBlankLines(current.preambleLines).join('\n');
    delete current.preambleLines;
    const taken = new Set();
    for (const item of current.entries) {
      const dateMatch = ENTRY_DATE.exec(item.title);
      item.entryDate = dateMatch ? dateMatch[1] : null;
      item.body = trimBlankLines(item.bodyLines).join('\n');
      delete item.bodyLines;
      item.slug = uniqueSlug(slugify(item.title), taken);
      taken.add(item.slug);
    }
  }
  const sectionSlugs = new Set();
  for (const current of doc.sections) {
    current.slug = uniqueSlug(slugify(current.title), sectionSlugs);
    sectionSlugs.add(current.slug);
  }
  return doc;
}

export function renderMarkdown(db) {
  const title = getMeta(db, 'title') || 'Project Memory';
  const preamble = getMeta(db, 'preamble');
  const blocks = [`# ${title}`];
  if (preamble) blocks.push(preamble);

  const sections = db
    .prepare('SELECT id, title, preamble FROM sections ORDER BY position')
    .all();
  const entryStatement = db.prepare(
    'SELECT title, body FROM entries WHERE section_id = ? ORDER BY position',
  );
  for (const section of sections) {
    const sectionBlocks = [`## ${section.title}`];
    if (section.preamble) sectionBlocks.push(section.preamble);
    for (const item of entryStatement.all(section.id)) {
      const body = item.body ? `\n\n${item.body}` : '';
      sectionBlocks.push(`### ${item.title}${body}`);
    }
    blocks.push(sectionBlocks.join('\n\n'));
  }
  return `${blocks.join('\n\n')}\n`;
}

function getMeta(db, key) {
  const row = db.prepare('SELECT value FROM meta WHERE key = ?').get(key);
  return row ? row.value : '';
}

function setMeta(db, key, value) {
  db.prepare(
    'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  ).run(key, value);
}

export function createStore(dbPath) {
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON');
  return db;
}

function resetSchema(db) {
  db.exec(`
    DROP TRIGGER IF EXISTS entries_after_insert;
    DROP TRIGGER IF EXISTS entries_after_delete;
    DROP TRIGGER IF EXISTS entries_after_update;
    DROP TABLE IF EXISTS entries_fts;
    DROP TABLE IF EXISTS entries;
    DROP TABLE IF EXISTS sections;
    DROP TABLE IF EXISTS meta;
  `);
  db.exec(SCHEMA);
}

export function importMarkdown(db, text) {
  const doc = parseMarkdown(text);
  resetSchema(db);
  db.exec('BEGIN');
  try {
    setMeta(db, 'title', doc.title || 'Project Memory');
    setMeta(db, 'preamble', doc.preamble);
    setMeta(db, 'line_ending', detectLineEnding(text));
    setMeta(db, 'schema_version', '1');
    setMeta(db, 'updated_at', new Date().toISOString());
    const insertSection = db.prepare(
      'INSERT INTO sections (slug, title, position, preamble) VALUES (?, ?, ?, ?)',
    );
    const insertEntry = db.prepare(
      'INSERT INTO entries (section_id, slug, title, position, entry_date, body) VALUES (?, ?, ?, ?, ?, ?)',
    );
    doc.sections.forEach((section, sectionIndex) => {
      const { lastInsertRowid } = insertSection.run(
        section.slug,
        section.title,
        sectionIndex,
        section.preamble,
      );
      section.entries.forEach((item, entryIndex) => {
        insertEntry.run(
          lastInsertRowid,
          item.slug,
          item.title,
          entryIndex,
          item.entryDate,
          item.body,
        );
      });
    });
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  return doc;
}

function detectLineEnding(text) {
  return text.includes('\r\n') ? '\r\n' : '\n';
}

function preferredLineEnding(db, mdPath) {
  const stored = getMeta(db, 'line_ending');
  if (stored) return stored;
  if (!existsSync(mdPath)) return '\n';
  return detectLineEnding(readFileSync(mdPath, 'utf8'));
}

export function exportMarkdown(db, mdPath) {
  const lineEnding = preferredLineEnding(db, mdPath);
  const markdown = renderMarkdown(db).replace(/\n/g, lineEnding);
  setMeta(db, 'updated_at', new Date().toISOString());
  const temporaryPath = `${mdPath}.tmp-${process.pid}`;
  writeFileSync(temporaryPath, markdown, 'utf8');
  try {
    renameSync(temporaryPath, mdPath);
  } catch (error) {
    rmSync(temporaryPath, { force: true });
    throw error;
  }
  return markdown;
}

function resolveSection(db, reference) {
  const row = db
    .prepare(
      'SELECT id, title, slug, position FROM sections WHERE slug = ? OR lower(title) = lower(?) ORDER BY position LIMIT 1',
    )
    .get(reference, reference);
  if (!row) throw new Error(`Unknown section: ${reference}`);
  return row;
}

function readBody(bodyFile) {
  if (!bodyFile) return '';
  if (bodyFile === '-') return readFileSync(0, 'utf8').replace(/\s+$/, '');
  return readFileSync(resolve(process.cwd(), bodyFile), 'utf8').replace(/\s+$/, '');
}

const commands = {
  import(options) {
    const mdPath = resolve(process.cwd(), options.md || defaultMarkdownPath);
    const dbPath = resolve(process.cwd(), options.db || defaultDbPath);
    if (!existsSync(mdPath)) throw new Error(`Memory file not found: ${mdPath}`);
    const db = createStore(dbPath);
    try {
      const doc = importMarkdown(db, readFileSync(mdPath, 'utf8'));
      const entryCount = doc.sections.reduce((total, section) => total + section.entries.length, 0);
      console.log(
        `Imported ${doc.sections.length} sections and ${entryCount} entries into ${dbPath}`,
      );
    } finally {
      db.close();
    }
  },

  export(options) {
    const mdPath = resolve(process.cwd(), options.md || defaultMarkdownPath);
    const dbPath = resolve(process.cwd(), options.db || defaultDbPath);
    const db = createStore(dbPath);
    try {
      exportMarkdown(db, mdPath);
      console.log(`Exported ${mdPath}`);
    } finally {
      db.close();
    }
  },

  add(options) {
    if (!options.section) throw new Error('--section is required');
    if (!options.title) throw new Error('--title is required');
    const dbPath = resolve(process.cwd(), options.db || defaultDbPath);
    const mdPath = resolve(process.cwd(), options.md || defaultMarkdownPath);
    const db = createStore(dbPath);
    try {
      const section = resolveSection(db, options.section);
      const body = readBody(options['body-file']);
      const position =
        db
          .prepare('SELECT COALESCE(MAX(position), -1) + 1 AS next FROM entries WHERE section_id = ?')
          .get(section.id).next;
      const taken = new Set(
        db
          .prepare('SELECT slug FROM entries WHERE section_id = ?')
          .all(section.id)
          .map((row) => row.slug),
      );
      const slug = uniqueSlug(slugify(options.title), taken);
      const dateMatch = ENTRY_DATE.exec(options.title);
      const entryDate = options.date || (dateMatch ? dateMatch[1] : null);
      const { lastInsertRowid } = db
        .prepare(
          'INSERT INTO entries (section_id, slug, title, position, entry_date, body) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .run(section.id, slug, options.title, position, entryDate, body);
      console.log(`Added entry ${lastInsertRowid} to "${section.title}"`);
      exportMarkdown(db, mdPath);
      console.log(`Exported ${mdPath}`);
    } finally {
      db.close();
    }
  },

  list(options) {
    const dbPath = resolve(process.cwd(), options.db || defaultDbPath);
    const db = createStore(dbPath);
    try {
      const limit = Number(options.limit || 200);
      const rows = options.section
        ? db
            .prepare(
              `SELECT e.id, s.title AS section, e.title, e.entry_date
               FROM entries e JOIN sections s ON s.id = e.section_id
               WHERE s.slug = ? OR lower(s.title) = lower(?)
               ORDER BY s.position, e.position LIMIT ?`,
            )
            .all(options.section, options.section, limit)
        : db
            .prepare(
              `SELECT e.id, s.title AS section, e.title, e.entry_date
               FROM entries e JOIN sections s ON s.id = e.section_id
               ORDER BY s.position, e.position LIMIT ?`,
            )
            .all(limit);
      for (const row of rows) {
        console.log(`${String(row.id).padStart(3)}  [${row.section}]  ${row.title}`);
      }
      console.log(`${rows.length} entries`);
    } finally {
      db.close();
    }
  },

  search(options, positional) {
    const query = options.query || positional[0];
    if (!query) throw new Error('A search query is required');
    const dbPath = resolve(process.cwd(), options.db || defaultDbPath);
    const db = createStore(dbPath);
    try {
      const limit = Number(options.limit || 25);
      const rows = db
        .prepare(
          `SELECT e.id, s.title AS section, e.title,
                  snippet(entries_fts, 1, '[', ']', ' … ', 12) AS excerpt
           FROM entries_fts
           JOIN entries e ON e.id = entries_fts.rowid
           JOIN sections s ON s.id = e.section_id
           WHERE entries_fts MATCH ?
           ORDER BY bm25(entries_fts) LIMIT ?`,
        )
        .all(query, limit);
      for (const row of rows) {
        console.log(`${String(row.id).padStart(3)}  [${row.section}]  ${row.title}`);
        if (row.excerpt) console.log(`     ${row.excerpt.replace(/\s+/g, ' ')}`);
      }
      console.log(`${rows.length} matches`);
    } finally {
      db.close();
    }
  },

  delete(options, positional) {
    const id = Number(options.id || positional[0]);
    if (!Number.isInteger(id)) throw new Error('A numeric entry id is required');
    const dbPath = resolve(process.cwd(), options.db || defaultDbPath);
    const mdPath = resolve(process.cwd(), options.md || defaultMarkdownPath);
    const db = createStore(dbPath);
    try {
      const row = db
        .prepare(
          `SELECT e.title, s.title AS section
           FROM entries e JOIN sections s ON s.id = e.section_id WHERE e.id = ?`,
        )
        .get(id);
      if (!row) throw new Error(`No entry with id ${id}`);
      db.prepare('DELETE FROM entries WHERE id = ?').run(id);
      console.log(`Deleted entry ${id} ("${row.title}") from "${row.section}"`);
      exportMarkdown(db, mdPath);
      console.log(`Exported ${mdPath}`);
    } finally {
      db.close();
    }
  },

  show(options, positional) {
    const id = Number(options.id || positional[0]);
    if (!Number.isInteger(id)) throw new Error('A numeric entry id is required');
    const dbPath = resolve(process.cwd(), options.db || defaultDbPath);
    const db = createStore(dbPath);
    try {
      const row = db
        .prepare(
          `SELECT e.title, s.title AS section, e.body
           FROM entries e JOIN sections s ON s.id = e.section_id WHERE e.id = ?`,
        )
        .get(id);
      if (!row) throw new Error(`No entry with id ${id}`);
      console.log(`# ${row.title}\n\nSection: ${row.section}\n\n${row.body}`);
    } finally {
      db.close();
    }
  },
};

function parseArguments(argv) {
  const options = {};
  const positional = [];
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument.startsWith('--')) {
      const key = argument.slice(2);
      const next = argv[index + 1];
      if (next === undefined || next.startsWith('--')) {
        options[key] = true;
      } else {
        options[key] = next;
        index += 1;
      }
    } else {
      positional.push(argument);
    }
  }
  return { options, positional };
}

function main() {
  const [command, ...rest] = process.argv.slice(2);
  const { options, positional } = parseArguments(rest);
  if (!command || command === 'help' || options.help) {
    console.log(`Usage: node scripts/memory-store.mjs <command> [options]

Commands:
  import                 Parse memory.md into memory.db (replaces existing rows)
  export                 Write memory.md from memory.db
  add                    Add an entry: --section <name> --title <text> [--date YYYY-MM-DD] [--body-file <path|->]
  list                   List entries: [--section <name>] [--limit N]
  search <query>         Full-text search entries [--limit N]
  show <id>              Print one entry
  delete <id>            Delete one entry and regenerate the Markdown export

Common options:
  --db <path>            Database path (default: .agents/skills/memory/memory.db)
  --md <path>            Markdown path (default: .agents/skills/memory/memory.md)`);
    return;
  }
  const handler = commands[command];
  if (!handler) throw new Error(`Unknown command: ${command}`);
  handler(options, positional);
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  try {
    main();
  } catch (error) {
    console.error(`memory-store: ${error.message}`);
    process.exitCode = 1;
  }
}

export { defaultDbPath, defaultMarkdownPath, SCHEMA };
