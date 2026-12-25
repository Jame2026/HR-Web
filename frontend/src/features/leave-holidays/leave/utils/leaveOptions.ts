export interface LeaveOption {
  id: string;
  name: string;
  name_km?: string;
  days: number;
}

export const MAX_LEAVE_OPTIONS = 30;

const DEFAULT_LEAVE_OPTIONS: Record<string, readonly LeaveOption[]> = {
  special: [
    { id: "sp_marriage_employee", name: "Employee's own wedding", name_km: "ការរៀបអាពាហ៍ពិពាហ៍ផ្ទាល់ខ្លួន", days: 3 },
    { id: "sp_childbirth", name: "Wife gives birth", name_km: "ប្រពន្ធសំរាលកូន", days: 1 },
    { id: "sp_marriage_child", name: "Wedding of employee's child", name_km: "រៀបអាពាហ៍ពិពាហ៍កូន", days: 1 },
    { id: "sp_death_immediate", name: "Death of spouse, child or parent", name_km: "ប្តី ប្រពន្ធ កូន ឪពុក ម្តាយទទួលមរណភាព", days: 3 },
    { id: "sp_death_sibling", name: "Death of sibling or grandparent", name_km: "បងប្អូន ឬជីដូនជីតាទទួលមរណភាព", days: 1 },
  ],
  maternity: [
    { id: "ml_standard", name: "Standard Delivery — 90 Continuous Days", name_km: "សម្រាលកូនធម្មតា — 90 ថ្ងៃជាប់គ្នា", days: 90 },
    { id: "ml_cesarean", name: "Caesarean Section / Complication Delivery (90 Days)", name_km: "សម្រាលកូនដោយវះកាត់ / មានផលវិបាក (90 ថ្ងៃ)", days: 90 },
    { id: "ml_miscarriage", name: "Miscarriage / Medical Interruption per Medical Certificate", name_km: "រលូតកូន / បញ្ឈប់ការមានផ្ទៃពោះ តាមវិញ្ញាបនបត្រពេទ្យ", days: 30 },
  ],
};

export function defaultLeaveOptions(slug: string): LeaveOption[] {
  return (DEFAULT_LEAVE_OPTIONS[slug] ?? []).map((option) => ({ ...option }));
}

export function resolveLeaveOptions(saved: readonly LeaveOption[] | null | undefined, slug: string): LeaveOption[] {
  const defaults = defaultLeaveOptions(slug);
  if (!saved) return defaults;
  return saved.map((option) => ({
    ...option,
    name_km: option.name_km ?? defaults.find((item) => item.id === option.id && item.name === option.name)?.name_km,
  }));
}

export function leaveOptionName(option: LeaveOption, language: string | undefined): string {
  return (language?.startsWith("km") && option.name_km?.trim()) || option.name;
}

export function supportsLeaveOptions(slug: string): boolean {
  return slug in DEFAULT_LEAVE_OPTIONS;
}

export function findLeaveOption(options: readonly LeaveOption[], value: string | null | undefined): LeaveOption | undefined {
  if (!value) return undefined;
  return options.find((option) => option.id === value || option.name === value || option.name_km === value);
}

export function leaveOptionEndDate(startDate: string, option: LeaveOption | undefined): string | null {
  if (!startDate || !option || option.days <= 0) return null;
  const end = new Date(`${startDate}T00:00:00Z`);
  if (Number.isNaN(end.getTime())) return null;
  end.setUTCDate(end.getUTCDate() + option.days - 1);
  return end.toISOString().slice(0, 10);
}

export interface InvalidLeaveOption {
  index: number;
  field: "name" | "name_km";
}

export function findInvalidLeaveOption(options: readonly LeaveOption[]): InvalidLeaveOption | null {
  const seen = { name: new Set<string>(), name_km: new Set<string>() };
  for (const [index, option] of options.entries()) {
    const name = option.name.trim().toLowerCase();
    const khmerName = option.name_km?.trim().toLowerCase();
    if (!name || seen.name.has(name)) return { index, field: "name" };
    if (khmerName && seen.name_km.has(khmerName)) return { index, field: "name_km" };
    seen.name.add(name);
    if (khmerName) seen.name_km.add(khmerName);
  }
  return null;
}
