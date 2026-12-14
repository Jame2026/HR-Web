const HTML_ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  ldquo: '\u201C', rdquo: '\u201D', lsquo: '\u2018', rsquo: '\u2019', hellip: '\u2026',
};

const METADATA_LINE_RE = /^\[(?:Remark|Attachment|Category|Approval Condition|Stage|Endorsed|Cancelled)\b[^\]]*\]\s*$/i;

export function decodeLeaveText(value: string | null | undefined): string | null {
  if (typeof value !== 'string' || !value) return value ?? null;
  return value.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, entity: string) => {
    if (!entity) return match;
    if (entity.startsWith('#')) {
      const code = entity[1]?.toLowerCase() === 'x'
        ? Number.parseInt(entity.slice(2), 16)
        : Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return HTML_ENTITIES[entity] ?? match;
  });
}

export function cleanLeaveReason(raw: string | null | undefined): string | null {
  const decoded = decodeLeaveText(raw);
  if (!decoded) return null;
  const cleaned = decoded
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !METADATA_LINE_RE.test(line))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || null;
}
