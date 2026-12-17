export function isFullTimeEmploymentType(employmentType: string | null | undefined): boolean {
  const normalized = (employmentType ?? '').replace(/[\s_-]+/g, '').toLowerCase();
  return normalized === '' || normalized === 'fulltime';
}
