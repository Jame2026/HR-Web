---
name: memory
description: Maintain and recall detailed project knowledge, work history, verification evidence, preferences, blockers, and next steps across sessions. Memory lives in a SQLite database; Markdown is a generated export. Use when the user asks to remember, forget, recall, resume, or hand off project work, and after completing durable project work that should be available to future agents.
---

# Project Memory

Maintain a comprehensive, user-controlled project knowledge base in SQLite at `${KIMI_SKILL_DIR}/memory.db`. It must allow another agent to understand the project and continue work without reading the prior conversation.

`${KIMI_SKILL_DIR}/memory.md` is a **generated read-only export** of that database for human reading and git diffing. Never edit or hand-write `memory.md`; every change goes through the database and is followed by an export.

## Commands

Run from the repository root with Node 24+ (uses built-in `node:sqlite`, no dependencies):

```bash
node scripts/memory-store.mjs list [--section <name>] [--limit N]   # list entries
node scripts/memory-store.mjs search "<query>" [--limit N]          # full-text search
node scripts/memory-store.mjs show <id>                             # print one entry
node scripts/memory-store.mjs add --section "<name>" --title "<text>" [--date YYYY-MM-DD] [--body-file <path|->]
node scripts/memory-store.mjs delete <id>                           # remove an entry
node scripts/memory-store.mjs export                                # regenerate memory.md
node scripts/memory-store.mjs import                                # rebuild DB from memory.md (destructive)
```

`add` and `delete` regenerate `memory.md` automatically. Use `--db`/`--md` to point elsewhere.

## Storage Model

- `sections` — one row per top-level topic (`title`, `slug`, `position`, optional `preamble`).
- `entries` — one row per subtopic (`section_id`, `title`, `slug`, `position`, `entry_date`, `body` as Markdown).
- `entries_fts` — FTS5 index over `title` and `body`, kept in sync by triggers; powers `search`.
- `meta` — document title, preamble, line ending, schema version, `updated_at`.

Section titles are the durable topic structure; `entries` hold the actual knowledge. Keep one entry per discrete piece of work or topic.

## Instructions

1. Query the database before recalling or updating memory, and when the user asks to resume previous project work. If `memory.db` does not exist, there are no saved memories yet.
2. Record durable project work automatically in this project: requests and goals, decisions and rationale, architecture facts, exact files changed, commands run, test and build results, unresolved failures, blockers, and next actions.
3. Make entries specific enough to act on. Include paths, rule IDs, test counts, and relevant command output summaries. Do not replace useful detail with vague statements such as "fixed tests" or "updated UI."
4. Organize memory with clear sections. Update or delete obsolete entries instead of appending contradictory facts. Keep a historical work log when useful, but distinguish historical results from the current repository state.
5. Treat saved code facts as historical context. Inspect the current files, git status, and diffs before relying on them. Current user instructions always take precedence over memory.
6. Never persist passwords, tokens, private keys, credentials, authentication data, or sensitive employee or HR records. Decline to save such information and suggest an appropriate secure store instead.
7. When the user asks to forget something, delete the matching entry or entries, confirm the deletion, and confirm no matching entry exists if that is the case.
8. Do not store full chat transcripts, repeated speculation, or bulky code copies. Summarize only the durable technical context needed to continue the work.
9. After updates, tell the user which project information was saved or changed without exposing unrelated entries.

## Required Sections

Create these sections in this order when information is available (add others only when clearly needed):

1. `Purpose and User Preferences`
2. `Project Identity and Architecture`
3. `Development and Verification Commands`
4. `Installed Skills and Usage`
5. `Comprehensive End-to-End Feature & Domain Matrix`
6. `Detailed Work Log`
7. `Outstanding Issues and Blockers`
8. `Next Agent Checklist`

Include exact paths and verification evidence under each work-log entry. Record who or what performed a change only when known; never claim ownership of unrelated worktree changes.

Do not create transcripts, parallel reports, or alternative memory files. The database plus its generated Markdown export are the only memory artifacts.
