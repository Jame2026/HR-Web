export type PartialMonthRuleOperator = "lt" | "lte" | "between" | "gte" | "gt" | "eq";
export type PartialMonthMethod = "proportional" | "earning_rules" | "full_month" | "none";
export type RoundingMethod = "nearest" | "up" | "down" | "nearest_half";
export type ProbationEarlyExitTreatment = "forfeit" | "credit" | "manual";
export type MonthlyEntitlementSource = "employee_allowance" | "fixed";

export interface PartialMonthRule {
  id: string;
  operator: PartialMonthRuleOperator;
  min_days: number | null;
  max_days: number | null;
  earning: number;
  priority: number;
  is_active: boolean;
}

export interface UiMessage {
  text: string;
  values?: Record<string, string | number>;
}

export interface PartialMonthRuleValidation {
  errors: UiMessage[];
  warnings: UiMessage[];
}

export const MAX_RULE_DAYS = 31;

export const PARTIAL_MONTH_OPERATOR_OPTIONS: ReadonlyArray<{ value: PartialMonthRuleOperator; label: string }> = [
  { value: "lt", label: "Less than" },
  { value: "lte", label: "At most" },
  { value: "between", label: "Between" },
  { value: "gte", label: "At least" },
  { value: "gt", label: "More than" },
  { value: "eq", label: "Exactly" },
];

export const DEFAULT_PARTIAL_MONTH_RULES: readonly PartialMonthRule[] = [
  { id: "rule-under-15", operator: "lt", min_days: null, max_days: 15, earning: 0, priority: 1, is_active: true },
  { id: "rule-15-to-20", operator: "between", min_days: 15, max_days: 20, earning: 1, priority: 2, is_active: true },
  { id: "rule-21-plus", operator: "gte", min_days: 21, max_days: null, earning: 1.5, priority: 3, is_active: true },
];

export function cloneDefaultPartialMonthRules(): PartialMonthRule[] {
  return DEFAULT_PARTIAL_MONTH_RULES.map((rule) => ({ ...rule }));
}

export function usesLowerBound(operator: PartialMonthRuleOperator): boolean {
  return operator === "between" || operator === "gte" || operator === "gt" || operator === "eq";
}

export function usesUpperBound(operator: PartialMonthRuleOperator): boolean {
  return operator === "between" || operator === "lt" || operator === "lte";
}

export function roundByPolicy(value: number, precision = 1, method: RoundingMethod = "nearest"): number {
  if (!Number.isFinite(value)) return 0;
  const safePrecision = Math.min(2, Math.max(0, Math.round(precision)));
  if (method === "nearest_half") {
    const halved = Math.round(value * 2) / 2;
    return Object.is(halved, -0) ? 0 : halved;
  }
  const factor = 10 ** safePrecision;
  const scaled = Number((value * factor).toFixed(6));
  const rounder = method === "up" ? Math.ceil : method === "down" ? Math.floor : Math.round;
  const rounded = rounder(scaled) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function ruleMatches(rule: PartialMonthRule, days: number): boolean {
  switch (rule.operator) {
    case "lt": return rule.max_days !== null && days < rule.max_days;
    case "lte": return rule.max_days !== null && days <= rule.max_days;
    case "gt": return rule.min_days !== null && days > rule.min_days;
    case "gte": return rule.min_days !== null && days >= rule.min_days;
    case "eq": return rule.min_days !== null && days === rule.min_days;
    case "between":
      return rule.min_days !== null && rule.max_days !== null && days >= rule.min_days && days <= rule.max_days;
    default: return false;
  }
}

export function pickEarningRule(rules: readonly PartialMonthRule[], days: number): PartialMonthRule | null {
  const candidates = rules
    .filter((rule) => rule.is_active && ruleMatches(rule, days))
    .sort((a, b) => b.priority - a.priority);
  return candidates[0] ?? null;
}

function formatDayRuns(days: number[]): string {
  const runs: string[] = [];
  let start = days[0];
  let previous = days[0];
  for (const day of days.slice(1).concat(Number.NaN)) {
    if (day === previous + 1) {
      previous = day;
      continue;
    }
    runs.push(start === previous ? `${start}` : `${start}–${previous}`);
    start = day;
    previous = day;
  }
  return runs.join(", ");
}

function structuralErrors(rule: PartialMonthRule, ruleNumber: number): UiMessage[] {
  const errors: UiMessage[] = [];
  if (rule.operator === "between") {
    if (rule.min_days === null || rule.max_days === null) {
      errors.push({ text: "Rule {{rule}}: a range needs both a minimum and a maximum", values: { rule: ruleNumber } });
    } else if (rule.min_days > rule.max_days) {
      errors.push({
        text: "Rule {{rule}}: minimum {{min}} is greater than maximum {{max}}",
        values: { rule: ruleNumber, min: rule.min_days, max: rule.max_days },
      });
    }
  } else if (
    (usesLowerBound(rule.operator) && rule.min_days === null) ||
    (usesUpperBound(rule.operator) && rule.max_days === null)
  ) {
    errors.push({ text: "Rule {{rule}}: enter the number of days", values: { rule: ruleNumber } });
  }
  if (!Number.isFinite(rule.earning) || rule.earning < 0 || rule.earning > MAX_RULE_DAYS) {
    errors.push({ text: "Rule {{rule}}: earning must be between 0 and {{max}}", values: { rule: ruleNumber, max: MAX_RULE_DAYS } });
  }
  return errors;
}

export function validatePartialMonthRules(
  rules: readonly PartialMonthRule[],
  options: { requireCoverage: boolean } = { requireCoverage: true }
): PartialMonthRuleValidation {
  const errors: UiMessage[] = [];
  const warnings: UiMessage[] = [];
  rules.forEach((rule, index) => errors.push(...structuralErrors(rule, index + 1)));
  if (errors.length > 0) return { errors, warnings };

  const active = rules.map((rule, index) => ({ rule, index })).filter(({ rule }) => rule.is_active);
  if (options.requireCoverage && active.length === 0) {
    return { errors: [{ text: "Add at least one active earning rule" }], warnings };
  }

  const uncovered: number[] = [];
  const conflictPairs = new Map<string, number[]>();
  const overlapPairs = new Map<string, number[]>();
  for (let day = 1; day <= MAX_RULE_DAYS; day += 1) {
    const matching = active.filter(({ rule }) => ruleMatches(rule, day));
    if (matching.length === 0) uncovered.push(day);
    for (let i = 0; i < matching.length; i += 1) {
      for (let j = i + 1; j < matching.length; j += 1) {
        const a = matching[i];
        const b = matching[j];
        const key = `${a.index + 1}|${b.index + 1}`;
        const target = a.rule.priority === b.rule.priority ? conflictPairs : overlapPairs;
        target.set(key, [...(target.get(key) ?? []), day]);
      }
    }
  }

  for (const [pair, days] of conflictPairs) {
    const [a, b] = pair.split("|");
    errors.push({
      text: "Rule {{a}} and Rule {{b}} both match {{days}} day(s) with the same priority",
      values: { a, b, days: formatDayRuns(days) },
    });
  }
  for (const [pair, days] of overlapPairs) {
    const [a, b] = pair.split("|");
    warnings.push({
      text: "Rule {{a}} and Rule {{b}} overlap on {{days}} day(s); the higher priority wins",
      values: { a, b, days: formatDayRuns(days) },
    });
  }
  if (options.requireCoverage && uncovered.length > 0) {
    errors.push({ text: "No active rule covers {{days}} day(s)", values: { days: formatDayRuns(uncovered) } });
  }
  return { errors, warnings };
}

export function nextRuleId(rules: readonly PartialMonthRule[]): string {
  let index = rules.length + 1;
  const ids = new Set(rules.map((rule) => rule.id));
  while (ids.has(`rule-${index}`)) index += 1;
  return `rule-${index}`;
}
