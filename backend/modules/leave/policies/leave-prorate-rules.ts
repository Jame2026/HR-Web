import { z } from 'zod';

export const PARTIAL_MONTH_RULE_OPERATORS = ['lt', 'lte', 'between', 'gte', 'gt', 'eq'] as const;
export type PartialMonthRuleOperator = (typeof PARTIAL_MONTH_RULE_OPERATORS)[number];

export const PARTIAL_MONTH_METHODS = ['proportional', 'earning_rules', 'full_month', 'none'] as const;
export type PartialMonthMethod = (typeof PARTIAL_MONTH_METHODS)[number];

export const ROUNDING_METHODS = ['nearest', 'up', 'down', 'nearest_half'] as const;
export type RoundingMethod = (typeof ROUNDING_METHODS)[number];

export const PROBATION_EARLY_EXIT_TREATMENTS = ['forfeit', 'credit', 'manual'] as const;
export type ProbationEarlyExitTreatment = (typeof PROBATION_EARLY_EXIT_TREATMENTS)[number];

export const MONTHLY_ENTITLEMENT_SOURCES = ['employee_allowance', 'fixed'] as const;
export type MonthlyEntitlementSource = (typeof MONTHLY_ENTITLEMENT_SOURCES)[number];

export const MAX_RULE_DAYS = 31;
const SINGLE_LOWER_BOUND: ReadonlySet<PartialMonthRuleOperator> = new Set(['gte', 'gt', 'eq']);
const SINGLE_UPPER_BOUND: ReadonlySet<PartialMonthRuleOperator> = new Set(['lt', 'lte']);

export interface PartialMonthRule {
  id: string;
  operator: PartialMonthRuleOperator;
  min_days: number | null;
  max_days: number | null;
  earning: number;
  priority: number;
  is_active: boolean;
}

export interface PartialMonthRuleValidation {
  errors: string[];
  warnings: string[];
}

export const DEFAULT_PARTIAL_MONTH_RULES: readonly PartialMonthRule[] = [
  { id: 'rule-under-15', operator: 'lt', min_days: null, max_days: 15, earning: 0, priority: 1, is_active: true },
  { id: 'rule-15-to-20', operator: 'between', min_days: 15, max_days: 20, earning: 1, priority: 2, is_active: true },
  { id: 'rule-21-plus', operator: 'gte', min_days: 21, max_days: null, earning: 1.5, priority: 3, is_active: true },
];

const dayBound = z.number().int().min(0).max(MAX_RULE_DAYS).nullable();

export const partialMonthRuleSchema = z.object({
  id: z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/),
  operator: z.enum(PARTIAL_MONTH_RULE_OPERATORS),
  min_days: dayBound,
  max_days: dayBound,
  earning: z.number().min(0).max(MAX_RULE_DAYS),
  priority: z.number().int().min(1).max(999),
  is_active: z.boolean(),
}).strict();

export function cloneDefaultPartialMonthRules(): PartialMonthRule[] {
  return DEFAULT_PARTIAL_MONTH_RULES.map((rule) => ({ ...rule }));
}

export function roundByPolicy(value: number, precision = 1, method: RoundingMethod = 'nearest'): number {
  if (!Number.isFinite(value)) return 0;
  const safePrecision = Math.min(2, Math.max(0, Math.round(precision)));
  if (method === 'nearest_half') {
    const halved = Math.round(value * 2) / 2;
    return Object.is(halved, -0) ? 0 : halved;
  }
  const factor = 10 ** safePrecision;
  const scaled = Number((value * factor).toFixed(6));
  const rounder = method === 'up' ? Math.ceil : method === 'down' ? Math.floor : Math.round;
  const rounded = rounder(scaled) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function ruleMatches(rule: PartialMonthRule, days: number): boolean {
  switch (rule.operator) {
    case 'lt': return rule.max_days !== null && days < rule.max_days;
    case 'lte': return rule.max_days !== null && days <= rule.max_days;
    case 'gt': return rule.min_days !== null && days > rule.min_days;
    case 'gte': return rule.min_days !== null && days >= rule.min_days;
    case 'eq': return rule.min_days !== null && days === rule.min_days;
    case 'between':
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

export function describeRule(rule: PartialMonthRule): string {
  switch (rule.operator) {
    case 'lt': return `less than ${rule.max_days} days`;
    case 'lte': return `${rule.max_days} days or fewer`;
    case 'gt': return `more than ${rule.min_days} days`;
    case 'gte': return `${rule.min_days} days or more`;
    case 'eq': return `exactly ${rule.min_days} days`;
    case 'between': return `${rule.min_days}–${rule.max_days} days`;
    default: return 'unknown rule';
  }
}

function structuralErrors(rule: PartialMonthRule, label: string): string[] {
  const errors: string[] = [];
  if (rule.operator === 'between') {
    if (rule.min_days === null || rule.max_days === null) errors.push(`${label}: a range needs both a minimum and a maximum`);
    else if (rule.min_days > rule.max_days) errors.push(`${label}: minimum ${rule.min_days} is greater than maximum ${rule.max_days}`);
  }
  if (SINGLE_LOWER_BOUND.has(rule.operator) && rule.min_days === null) errors.push(`${label}: enter the number of days`);
  if (SINGLE_UPPER_BOUND.has(rule.operator) && rule.max_days === null) errors.push(`${label}: enter the number of days`);
  return errors;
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
  return runs.join(', ');
}

export function validatePartialMonthRules(
  rules: readonly PartialMonthRule[],
  options: { requireCoverage: boolean } = { requireCoverage: true },
): PartialMonthRuleValidation {
  const errors: string[] = [];
  const warnings: string[] = [];
  const ids = new Set<string>();

  rules.forEach((rule, index) => {
    const label = `Rule ${index + 1}`;
    if (ids.has(rule.id)) errors.push(`${label}: duplicate rule id`);
    ids.add(rule.id);
    errors.push(...structuralErrors(rule, label));
  });
  if (errors.length > 0) return { errors, warnings };

  const active = rules.map((rule, index) => ({ rule, index })).filter(({ rule }) => rule.is_active);
  if (options.requireCoverage && active.length === 0) {
    return { errors: ['Add at least one active earning rule'], warnings };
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
        const key = `Rule ${a.index + 1} and Rule ${b.index + 1}`;
        const target = a.rule.priority === b.rule.priority ? conflictPairs : overlapPairs;
        target.set(key, [...(target.get(key) ?? []), day]);
      }
    }
  }

  for (const [pair, days] of conflictPairs) {
    errors.push(`${pair} both match ${formatDayRuns(days)} day(s) with the same priority`);
  }
  for (const [pair, days] of overlapPairs) {
    warnings.push(`${pair} overlap on ${formatDayRuns(days)} day(s); the higher priority wins`);
  }
  if (options.requireCoverage && uncovered.length > 0) {
    errors.push(`No active rule covers ${formatDayRuns(uncovered)} day(s)`);
  }
  return { errors, warnings };
}

export function normalizePartialMonthRules(raw: unknown, fallback: readonly PartialMonthRule[]): PartialMonthRule[] {
  if (!Array.isArray(raw)) return fallback.map((rule) => ({ ...rule }));
  const parsed: PartialMonthRule[] = [];
  for (const item of raw.slice(0, 50)) {
    const result = partialMonthRuleSchema.safeParse(item);
    if (result.success) parsed.push(result.data);
  }
  return parsed;
}
