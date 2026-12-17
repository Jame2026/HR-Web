import { z } from 'zod';
import { ValidationError } from '../../../../utils/http-error.js';

const filesSchema = z.array(z.object({
  name: z.string().trim().min(1).max(500),
  url: z.string().trim().min(1).max(4000),
}).strict()).min(2).max(10);

// One file keeps the original URL and name columns. Only collections use JSON text.
export function missionAttachments(value?: string | null, name?: string | null) {
  if (!value) return [];
  if (!value.trimStart().startsWith('[')) {
    if (value.length > 4000) throw new ValidationError('Mission attachment URL is too long');
    return [{ url: value, name: name || 'Attachment' }];
  }
  let parsed: unknown;
  try { parsed = JSON.parse(value); }
  catch { throw new ValidationError('Invalid mission attachment list'); }
  const result = filesSchema.safeParse(parsed);
  if (!result.success || new Set(result.data.map(file => file.url)).size !== result.data.length) {
    throw new ValidationError('Provide up to 10 distinct mission attachments');
  }
  return result.data;
}
