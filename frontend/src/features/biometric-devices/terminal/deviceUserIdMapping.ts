import type { TerminalDevice, TerminalEmployee } from "./types";

export function getDeviceUserId(_device: TerminalDevice | undefined, employee: TerminalEmployee) {
  return employee.biometric_user_id || null;
}
