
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
