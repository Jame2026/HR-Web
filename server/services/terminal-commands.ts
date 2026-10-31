/**
 * ZKTeco ADMS commands queued in biometric_device_commands. The device protocol sends each row to the
 * machine verbatim (`C:<id>:<command>` lines, see biometric.service.ts), so commands are only ever built
 * here from validated parts: a numeric PIN, a cleaned name and a finger index. Ported from the terminal
 * screen (client/src/features/time-attendance/terminal), which used to write raw command strings.
 */

/** Device PINs: 1-14 digits, sent without leading zeros (the browser used parseInt). */
export function devicePin(raw: string | null | undefined): string | null {
  const value = (raw ?? '').trim();
  if (!/^\d{1,14}$/.test(value)) return null;
  return String(Number.parseInt(value, 10));
}

/** Name field: printable characters only (no tabs, line breaks or other separators), at most 24. */
export function deviceName(raw: string, pin: string): string {
  const clean = raw.replace(/[\u0000-\u001f\u007f&=]/g, ' ').replace(/\s+/g, ' ').trim();
  return (clean || `User ${pin}`).slice(0, 24);
}

export const userInfoCommand = (pin: string, name: string) =>
  `DATA UPDATE USERINFO PIN=${pin}\tName=${deviceName(name, pin)}\tPri=0\tPasswd=\tCard=\tGrp=1`;
export const deleteUserCommand = (pin: string) => `DATA DELETE USERINFO PIN=${pin}`;
/** Finger index 0-9 (ZKTeco FID). */
export function enrollFingerprintCommand(pin: string, fingerId: number) {
  if (!Number.isInteger(fingerId) || fingerId < 0 || fingerId > 9) throw new RangeError('Finger index must be 0-9');
  return `ENROLL_FP PIN=${pin}&FID=${fingerId}&RETRY=3`;
}

/** Display name the terminal screen used: "last first". */
export const employeeDeviceName = (e: { first_name?: string | null; last_name?: string | null }) =>
  `${e.last_name || ''} ${e.first_name || ''}`.trim();

// Authoritative IDs read from the MB460 Plus at KampongThom (device IDs, not employee codes).
// Copied from client/src/features/time-attendance/terminal/deviceUserIdMapping.ts.
const MB460_KAMPONG_THOM_SERIAL = 'TTQ5255000213';
const MB460_KAMPONG_THOM_USER_IDS: Record<string, string> = {
  'kan mab': '2', 'ngim kimsel': '3', 'tann chhai khy': '4', 'mom bora': '5',
  'horn kunthea': '7', 'so sovannasak': '8', 'yat orn': '9', 'sim sor': '12',
  'doeurn long': '13', 'hom sokpha': '14', 'kong sreyny': '15', 'taing bakksea': '16',
  'tin toeun': '17', 'tin tun': '19', 'hong teang': '20', 'cheam sreynat': '21',
  'kin kuy': '22', 'oueng meng se': '24', 'mom sokkhhoeurn': '25', 'choeun bophanith': '27',
  'phitsarath xaygnasith': '29', 'lek sreylorng': '30', 'luot seyla': '31', 'rorn rim': '32',
  'choeun bunsao': '33', 'poeu sreykhouch': '34', 'yorm sina': '35', 'vy salin': '37',
  'khon phak': '38', 'yun phea': '39',
};
const normalizeName = (name: string) => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase();

/** The user ID an employee has on a given device (getDeviceUserId in the browser). */
export function deviceUserId(deviceSerial: string | null | undefined, e: { first_name?: string | null; last_name?: string | null; biometric_user_id?: string | null }) {
  if (deviceSerial !== MB460_KAMPONG_THOM_SERIAL) return e.biometric_user_id || null;
  return MB460_KAMPONG_THOM_USER_IDS[normalizeName(`${e.first_name || ''} ${e.last_name || ''}`)]
    || MB460_KAMPONG_THOM_USER_IDS[normalizeName(`${e.last_name || ''} ${e.first_name || ''}`)]
    || e.biometric_user_id || null;
}

/** Next free PINs after the highest numeric one, zero-padded to 3 digits below 1000 (as the screen did). */
export function nextPins(existing: Array<string | null | undefined>, count: number): string[] {
  let max = 0;
  for (const value of existing) {
    const n = Number.parseInt(value || '0', 10);
    if (!Number.isNaN(n) && n > max) max = n;
  }
  return Array.from({ length: count }, (_, i) => {
    const n = max + i + 1;
    return n < 1000 ? String(n).padStart(3, '0') : String(n);
  });
}

/** Stored device user IDs: letters, digits, space, dot, dash or underscore (the punch matcher accepts "007" or "KPT 7"). */
export const DEVICE_USER_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,19}$/;
