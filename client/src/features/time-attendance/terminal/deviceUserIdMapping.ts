import type { TerminalDevice, TerminalEmployee } from "./types";

const MB460_KAMPONG_THOM_SERIAL = "TTQ5255000213";

// Authoritative IDs read from the MB460 Plus at KampongThom.
// These are device IDs, not company employee codes.
const mb460KampongThomUserIds: Record<string, string> = {
  "kan mab": "2", "ngim kimsel": "3", "tann chhai khy": "4", "mom bora": "5",
  "horn kunthea": "7", "so sovannasak": "8", "yat orn": "9", "sim sor": "12",
  "doeurn long": "13", "hom sokpha": "14", "kong sreyny": "15", "taing bakksea": "16",
  "tin toeun": "17", "tin tun": "19", "hong teang": "20", "cheam sreynat": "21",
  "kin kuy": "22", "oueng meng se": "24", "mom sokkhhoeurn": "25", "choeun bophanith": "27",
  "phitsarath xaygnasith": "29", "lek sreylorng": "30", "luot seyla": "31", "rorn rim": "32",
  "choeun bunsao": "33", "poeu sreykhouch": "34", "yorm sina": "35", "vy salin": "37",
  "khon phak": "38", "yun phea": "39",
};

const normalizeName = (name: string) => name.trim().replace(/\s+/g, " ").toLocaleLowerCase();

export function getDeviceUserId(device: TerminalDevice | undefined, employee: TerminalEmployee) {
  if (device?.device_serial !== MB460_KAMPONG_THOM_SERIAL) return employee.biometric_user_id || null;

  const firstLast = normalizeName(`${employee.first_name || ""} ${employee.last_name || ""}`);
  const lastFirst = normalizeName(`${employee.last_name || ""} ${employee.first_name || ""}`);
  return (
    mb460KampongThomUserIds[firstLast] ||
    mb460KampongThomUserIds[lastFirst] ||
    employee.biometric_user_id ||
    null
  );
}

export const usesAuthoritativeDeviceUserIds = (device: TerminalDevice | undefined) =>
  device?.device_serial === MB460_KAMPONG_THOM_SERIAL;
