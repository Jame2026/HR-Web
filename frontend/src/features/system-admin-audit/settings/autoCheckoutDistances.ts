export interface AlertDistanceInput { first: string; second: string }
export const emptyAlertDistances = (): AlertDistanceInput => ({ first: "", second: "" });

export function validateAlertDistances(input: AlertDistanceInput, radius?: number): string | null {
  if (!input.first.trim() && !input.second.trim()) return null;
  const first = Number(input.first);
  const second = Number(input.second);
  if (!input.first.trim() || !input.second.trim() || !Number.isFinite(first) || !Number.isFinite(second)
    || first <= 0 || first >= second || second > 100000) return "Enter both distances: first alert must be greater than 0 and below the second alert.";
  if (radius != null && second >= radius) return "Both alert distances must be below the office radius.";
  return null;
}

export function readAlertDistances(value?: string | null): AlertDistanceInput {
  if (value == null) return emptyAlertDistances();
  const parsed = JSON.parse(value);
  if (!parsed || typeof parsed.first_m !== "number" || typeof parsed.second_m !== "number") throw new Error("Invalid saved alert distances");
  const input = { first: String(parsed.first_m), second: String(parsed.second_m) };
  if (validateAlertDistances(input)) throw new Error("Invalid saved alert distances");
  return input;
}

export function serializeAlertDistances(input: AlertDistanceInput): string | null {
  const error = validateAlertDistances(input);
  if (error) throw new Error(error);
  return !input.first.trim() && !input.second.trim() ? null : JSON.stringify({ first_m: Number(input.first), second_m: Number(input.second) });
}

export function effectiveAlertDistances(branch: AlertDistanceInput, company: AlertDistanceInput, radius: number): AlertDistanceInput {
  if (branch.first.trim() || branch.second.trim()) return branch;
  if (company.first.trim() || company.second.trim()) return company;
  return { first: String(Number((radius * 0.5).toFixed(3))), second: String(Number((radius * 0.8).toFixed(3))) };
}
