/**
 * ADMS lines for copying users and fingerprint templates between terminals. Pure functions.
 * Every field is checked in both directions: a tab or line break would add a field or a command.
 * Error messages name the field only, never its value (templates and passwords must not reach logs).
 */
export const MAX_TEMPLATE_CHARS = 8192;
export const MAX_UPLOAD_CHARS = 5_000_000;
export const MAX_UPLOAD_LINES = 10_000;

export type MigrationUser = { pin: string; name: string; privilege: number; password: string; card: string };
export type MigrationTemplate = { pin: string; fingerId: number; size: number; valid: number; template: string };
/** What an item keeps, encrypted, between reading the source and writing the target. */
export type MigrationPayload = { user: MigrationUser; templates: MigrationTemplate[] };

export const MIGRATION_STEPS = ['query_user', 'query_fp', 'update_user', 'update_fp'] as const;
export type MigrationStep = (typeof MIGRATION_STEPS)[number];

function check(ok: boolean, field: string): void {
  if (!ok) throw new RangeError(`Invalid ${field}`);
}
const isText = (value: unknown, pattern: RegExp): value is string => typeof value === 'string' && pattern.test(value);
const isInt = (value: number, min: number, max: number) => Number.isInteger(value) && value >= min && value <= max;

const PIN = /^\d{1,14}$/;
/** No control characters or Unicode line separators. */
const NAME = /^[^\u0000-\u001f\u007f-\u009f\u2028\u2029]{0,64}$/;
const PASSWORD = /^[\x20-\x7e]{0,32}$/;
const CARD = /^[0-9A-Za-z[\]]{0,32}$/;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

function checkPin(pin: string) {
  check(isText(pin, PIN), 'PIN');
}

function checkUser(user: MigrationUser): MigrationUser {
  checkPin(user.pin);
  check(isText(user.name, NAME), 'Name');
  check(isInt(user.privilege, 0, 14), 'Pri');
  check(isText(user.password, PASSWORD), 'Passwd');
  check(isText(user.card, CARD), 'Card');
  return user;
}

function checkTemplate(entry: MigrationTemplate): MigrationTemplate {
  checkPin(entry.pin);
  check(isInt(entry.fingerId, 0, 9), 'FID');
  check(isText(entry.template, BASE64) && entry.template.length % 4 === 0 && entry.template.length <= MAX_TEMPLATE_CHARS, 'TMP');
  check(entry.valid === 0 || entry.valid === 1 || entry.valid === 3, 'Valid'); // 3 = duress finger
  // Firmware differs on whether Size counts the base64 text or the decoded bytes; it is sent back unchanged.
  check(entry.size === entry.template.length || entry.size === Buffer.from(entry.template, 'base64').length, 'Size');
  return entry;
}

export function queryUserInfoCommand(pin: string) {
  checkPin(pin);
  return `DATA QUERY USERINFO PIN=${pin}`;
}

export function queryFingerTmpCommand(pin: string) {
  checkPin(pin);
  return `DATA QUERY FINGERTMP PIN=${pin}`;
}

export function updateUserInfoCommand(user: MigrationUser) {
  const { pin, name, privilege, password, card } = checkUser(user);
  return `DATA UPDATE USERINFO PIN=${pin}\tName=${name}\tPri=${privilege}\tPasswd=${password}\tCard=${card}\tGrp=1`;
}

export function updateFingerTmpCommand(entry: MigrationTemplate) {
  const { pin, fingerId, size, valid, template } = checkTemplate(entry);
  return `DATA UPDATE FINGERTMP PIN=${pin}\tFID=${fingerId}\tSize=${size}\tValid=${valid}\tTMP=${template}`;
}

/** The line to deliver for a queued migration command. The payload is only needed by the update steps. */
export function renderMigrationCommand(
  step: MigrationStep, pin: string, fingerId: number | null, payload: MigrationPayload | null,
): string {
  if (step === 'query_user') return queryUserInfoCommand(pin);
  if (step === 'query_fp') return queryFingerTmpCommand(pin);
  if (step === 'update_user') {
    check(payload?.user.pin === pin, 'payload');
    return updateUserInfoCommand(payload!.user);
  }
  check(step === 'update_fp', 'step');
  const entry = payload?.templates.find((item) => item.fingerId === fingerId && item.pin === pin);
  check(Boolean(entry), 'payload');
  return updateFingerTmpCommand(entry!);
}

/** `KEY=value` pairs separated by tabs. Unknown keys are kept and ignored by the callers. */
function fields(text: string): Map<string, string> {
  const result = new Map<string, string>();
  for (const part of text.split('\t')) {
    if (!part) continue;
    const at = part.indexOf('=');
    check(at > 0, 'field');
    const key = part.slice(0, at);
    check(!result.has(key), 'duplicate field');
    result.set(key, part.slice(at + 1)); // base64 padding stays in the value
  }
  return result;
}

const integer = (value: string | undefined, field: string) => {
  check(isText(value, /^\d{1,5}$/), field);
  return Number(value);
};

function boundedLines(body: string): string[] {
  if (body.length > MAX_UPLOAD_CHARS) throw new RangeError('Upload is too large');
  const lines = body.split(/[\r\n]+/).filter(Boolean);
  if (lines.length > MAX_UPLOAD_LINES) throw new RangeError('Upload has too many lines');
  return lines;
}

/**
 * USER and FP lines of an OPERLOG upload. Other lines are ignored; a bad line is reported
 * (by its number among the non-empty lines) without losing the rest.
 */
export function parseOperlogUpload(body: string) {
  const users: MigrationUser[] = [];
  const templates: MigrationTemplate[] = [];
  const rejected: Array<{ line: number; reason: string }> = [];
  boundedLines(body).forEach((line, index) => {
    const tag = line.startsWith('USER ') ? 'USER' : line.startsWith('FP ') ? 'FP' : null;
    if (!tag) return;
    try {
      const data = fields(line.slice(tag.length + 1));
      if (tag === 'USER') {
        users.push(checkUser({
          pin: data.get('PIN') ?? '',
          name: data.get('Name') ?? '',
          privilege: integer(data.get('Pri') || '0', 'Pri'),
          password: data.get('Passwd') ?? '',
          card: data.get('Card') ?? '',
        }));
      } else {
        templates.push(checkTemplate({
          pin: data.get('PIN') ?? '',
          fingerId: integer(data.get('FID'), 'FID'),
          size: integer(data.get('Size'), 'Size'),
          valid: integer(data.get('Valid'), 'Valid'),
          template: data.get('TMP') ?? '',
        }));
      }
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      rejected.push({ line: index + 1, reason: error.message });
    }
  });
  return { users, templates, rejected };
}

/** `ID=..&Return=..` lines posted to /iclock/devicecmd. */
export function parseCommandResults(body: string): Array<{ id: bigint; returnCode: number }> {
  return boundedLines(body).flatMap((line) => {
    const match = /^ID=(\d{1,18})&Return=(-?\d{1,9})(?=&|\s*$)/.exec(line);
    return match ? [{ id: BigInt(match[1]), returnCode: Number(match[2]) }] : [];
  });
}
