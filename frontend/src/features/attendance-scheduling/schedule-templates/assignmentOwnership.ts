import type { ScheduleTemplate } from "./types";

export interface TemplateOwnership {
  templateId: string;
  templateTitle: string;
  isCurrent: boolean;
}

export function isTemplateActive(template: Pick<ScheduleTemplate, "status">): boolean {
  return template.status !== "Disabled";
}

export function assignedIds(template: Pick<ScheduleTemplate, "assigned_employee_ids">): string[] {
  const ids = Array.isArray(template.assigned_employee_ids) ? template.assigned_employee_ids : [];
  return [...new Set(ids.filter((id): id is string => typeof id === "string" && id.length > 0))];
}

export function buildTemplateOwnership(
  templates: ScheduleTemplate[],
  currentTemplateId?: string,
): Map<string, TemplateOwnership> {
  const owners = new Map<string, TemplateOwnership>();
  for (const template of templates) {
    if (!isTemplateActive(template)) continue;
    for (const employeeId of assignedIds(template)) {
      if (owners.has(employeeId)) continue;
      owners.set(employeeId, {
        templateId: template.id,
        templateTitle: template.title,
        isCurrent: template.id === currentTemplateId,
      });
    }
  }
  return owners;
}

export function countActiveEmployees(template: ScheduleTemplate): number {
  return isTemplateActive(template) ? assignedIds(template).length : 0;
}

export function withActiveTotals(templates: ScheduleTemplate[]): ScheduleTemplate[] {
  return templates.map((template) => ({
    ...template,
    total_employee: countActiveEmployees(template),
  }));
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Only UUID ids exist as rows; browser-minted `st-…` templates live in the setting alone. */
export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

export function duplicateTemplate(template: ScheduleTemplate, id: string, now: string): ScheduleTemplate {
  return {
    ...template,
    id,
    title: `${template.title} (Copy)`,
    assigned_employee_ids: [],
    total_employee: 0,
    status: "Active",
    created_at: now,
  };
}

export function resolveTemplateForEmployeeDate(
  templates: ScheduleTemplate[],
  employeeId: string,
  date: string,
): ScheduleTemplate | undefined {
  const day = date.slice(0, 10);
  const periodMatches: Array<{ template: ScheduleTemplate; effectiveFrom: string }> = [];
  let hasPeriodData = false;

  for (const template of templates) {
    if (!isTemplateActive(template)) continue;
    const periods = template.assignment_periods;
    if (!Array.isArray(periods) || periods.length === 0) continue;
    hasPeriodData = true;
    for (const period of periods) {
      if (period.employee_id !== employeeId) continue;
      if (period.effective_from <= day && (!period.effective_to || day <= period.effective_to)) {
        periodMatches.push({ template, effectiveFrom: period.effective_from });
      }
    }
  }

  if (periodMatches.length > 0) {
    periodMatches.sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));
    return periodMatches[0].template;
  }

  if (hasPeriodData) {
    const legacy = templates.find(
      (template) => isTemplateActive(template)
        && !isUuid(template.id)
        && template.assigned_employee_ids?.includes(employeeId),
    );
    if (legacy) return legacy;
  }

  return templates.find(
    (template) => isTemplateActive(template) && template.assigned_employee_ids?.includes(employeeId),
  );
}
