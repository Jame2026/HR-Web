import { ValidationError } from '../../../utils/http-error.js';
import type { LeaveOption } from './leave-type-policy-config.js';

export const DEFAULT_LEAVE_OPTIONS: Readonly<Record<string, readonly LeaveOption[]>> = {
  special: [
    { id: 'sp_marriage_employee', name: "Employee's own wedding", name_km: 'ការរៀបអាពាហ៍ពិពាហ៍ផ្ទាល់ខ្លួន', days: 3 },
    { id: 'sp_childbirth', name: 'Wife gives birth', name_km: 'ប្រពន្ធសំរាលកូន', days: 1 },
    { id: 'sp_marriage_child', name: "Wedding of employee's child", name_km: 'រៀបអាពាហ៍ពិពាហ៍កូន', days: 1 },
    { id: 'sp_death_immediate', name: 'Death of spouse, child or parent', name_km: 'ប្តី ប្រពន្ធ កូន ឪពុក ម្តាយទទួលមរណភាព', days: 3 },
    { id: 'sp_death_sibling', name: 'Death of sibling or grandparent', name_km: 'បងប្អូន ឬជីដូនជីតាទទួលមរណភាព', days: 1 },
  ],
};

export function findRequestedLeaveOption(options: readonly LeaveOption[], reason: string): LeaveOption | undefined {
  const text = reason.trimStart();
  return options.find((option) =>
    [option.id, option.name, option.name_km].some((label) => label && text.startsWith(`[Category: ${label}]`)));
}

export function assertLeaveOptionDays(
  slug: string | null,
  savedOptions: readonly LeaveOption[] | null,
  reason: string | null | undefined,
  days: number,
): void {
  const options = savedOptions ?? (slug ? DEFAULT_LEAVE_OPTIONS[slug] : undefined) ?? [];
  const option = findRequestedLeaveOption(options, reason ?? '');
  if (!option || option.days <= 0 || days <= option.days) return;
  throw new ValidationError(`${option.name} allows up to ${option.days} day(s). You requested ${days} day(s).`);
}
