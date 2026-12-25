const META_PREFIX = '[EXIT_META:';

function metaEnd(text: string): number {
  let depth = 0;
  let quoted = false;
  for (let index = META_PREFIX.length; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '\\') index += 1;
      else if (char === '"') quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === '{') depth += 1;
    else if (char === '}') {
      depth -= 1;
      if (depth === 0) return text[index + 1] === ']' ? index + 2 : -1;
    }
  }
  return -1;
}

export function withoutExitMeta(reason: string): string {
  let text = reason;
  while (text.trimStart().startsWith(META_PREFIX)) {
    text = text.trimStart();
    const end = metaEnd(text);
    if (end === -1) return '';
    text = text.slice(end);
  }
  return text;
}

export function hideExitMeta(exit: Record<string, unknown>): void {
  if (typeof exit.reason_description === 'string') exit.reason_description = withoutExitMeta(exit.reason_description);
}
