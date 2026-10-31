import { api } from "@/shared/lib/apiClient";

/**
 * Supabase-style query builder over the scoped Express record APIs (server/routes/record-router.ts), so
 * onboarding/offboarding code keeps its `{ data, error }` handling. The server enforces access; it already
 * excludes soft-deleted rows, so `.is("deleted_at", null)` is a no-op here.
 */
const TABLES = {
  onboarding_requests: "/onboarding/requests",
  onboarding_documents: "/onboarding/documents",
  onboarding_checklist_tasks: "/onboarding/checklist-tasks",
  offboarding_requests: "/offboarding/requests",
  offboarding_tasks: "/offboarding/tasks",
  payroll_records: "/payroll/records",
  branch_payroll_policies: "/payroll/branch-policies",
  payroll_runs: "/payroll/runs",
  payroll_approvals: "/payroll/approvals",
  expense_records: "/finance/expenses",
  branch_finance_policies: "/finance/branch-policies",
  benefit_plans: "/benefits/plans",
  benefit_enrollments: "/benefits/enrollments",
  work_logs: "/work-logs",
  employee_movements: "/hr/movements",
  employee_exits: "/hr/exits",
  exit_types: "/hr/exit-types",
  exit_reason_types: "/hr/exit-reason-types",
  training_courses: "/hr/training/courses",
  training_enrollments: "/hr/training/enrollments",
  disciplinary_records: "/hr/disciplinary/records",
  warning_types: "/hr/disciplinary/warning-types",
  performance_goals: "/hr/performance/goals",
  performance_reviews: "/hr/performance/reviews",
  complaints_suggestions: "/hr/complaints",
} as const;

export type RecordTableName = keyof typeof TABLES;
type Row = Record<string, any>;
type Result<T> = { data: T; error: { message: string } | null };
type Filters = Record<string, unknown[]>;

const fail = <T,>(err: unknown): Result<T> => ({ data: null as T, error: { message: (err as Error)?.message || "Request failed" } });

function listUrl(base: string, filters: Filters, include: string[]) {
  const params = new URLSearchParams();
  for (const [key, values] of Object.entries(filters)) params.set(key, values.map(String).join(","));
  if (include.length) params.set("include", include.join(","));
  const query = params.toString();
  return query ? `${base}?${query}` : base;
}

abstract class Builder<T> implements PromiseLike<Result<T>> {
  protected filters: Filters = {};
  protected unsupported: string | null = null;
  protected sorts: Array<{ column: string; ascending: boolean }> = [];
  protected max: number | null = null;
  protected predicates: Array<(row: Row) => boolean> = [];
  protected mode: "many" | "single" | "maybeSingle" = "many";
  protected table: RecordTableName;
  constructor(table: RecordTableName) { this.table = table; }

  eq(column: string, value: unknown) { this.filters[column] = [value]; return this; }
  in(column: string, values: unknown[]) { this.filters[column] = values; return this; }
  is(column: string, value: null) {
    if (column !== "deleted_at" || value !== null) this.unsupported = `is(${column}) is not supported`;
    return this;
  }
  /** Client-side inequality filter; the server has already applied access scope. */
  neq(column: string, value: unknown) { this.predicates.push((row) => row[column] !== value); return this; }
  /** Client-side range filters; the server has already applied access scope. */
  gte(column: string, value: string | number) { this.predicates.push((row) => row[column] != null && row[column] >= value); return this; }
  lte(column: string, value: string | number) { this.predicates.push((row) => row[column] != null && row[column] <= value); return this; }
  /** Client-side filter for conditions the record APIs do not express (e.g. Supabase .or()). */
  where(predicate: (row: Row) => boolean) { this.predicates.push(predicate); return this; }
  order(column: string, options?: { ascending?: boolean }) { this.sorts.push({ column, ascending: options?.ascending !== false }); return this; }
  limit(count: number) { this.max = count; return this; }
  single() { this.mode = "single"; return this; }
  maybeSingle() { this.mode = "maybeSingle"; return this; }

  protected shape(rows: Row[]): Result<any> {
    let out = rows.filter((row) => this.predicates.every((test) => test(row)));
    for (const { column, ascending } of [...this.sorts].reverse()) {
      out = [...out].sort((a, b) => (a[column] === b[column] ? 0 : (a[column] ?? "") > (b[column] ?? "") === ascending ? 1 : -1));
    }
    if (this.max !== null) out = out.slice(0, this.max);
    if (this.mode === "many") return { data: out, error: null };
    if (out.length > 1 || (this.mode === "single" && out.length === 0)) {
      return { data: null, error: { message: out.length ? "Multiple rows returned" : "No rows returned" } };
    }
    return { data: out[0] ?? null, error: null };
  }

  protected async matchingIds(): Promise<string[]> {
    const ids = this.filters.id;
    if (ids && Object.keys(this.filters).length === 1) return ids.map(String);
    if (!Object.keys(this.filters).length) throw new Error("Refusing to change every row: add a filter");
    const rows = await api.get<Row[]>(listUrl(TABLES[this.table], this.filters, []));
    return rows.map((row) => row.id);
  }

  protected abstract run(): Promise<Result<T>>;

  then<A = Result<T>, B = never>(onFulfilled?: ((value: Result<T>) => A | PromiseLike<A>) | null, onRejected?: ((reason: unknown) => B | PromiseLike<B>) | null) {
    const run = this.unsupported ? Promise.resolve(fail<T>(new Error(this.unsupported))) : this.run().catch((err) => fail<T>(err));
    return run.then(onFulfilled, onRejected);
  }
}

class SelectBuilder extends Builder<any> {
  private include: string[];
  constructor(table: RecordTableName, include: string[]) { super(table); this.include = include; }
  protected async run() {
    return this.shape(await api.get<Row[]>(listUrl(TABLES[this.table], this.filters, this.include)));
  }
}

class UpdateBuilder extends Builder<any> {
  private returning = false;
  private patch: Row;
  constructor(table: RecordTableName, patch: Row) { super(table); this.patch = patch; }
  /** Columns are ignored: the server returns whole rows. */
  select(_columns?: string) { this.returning = true; return this; }
  protected async run() {
    const ids = await this.matchingIds();
    // The server sets updated_at itself and rejects it from clients.
    const { deleted_at: deletedAt, deleted_by: _deletedBy, updated_at: _updatedAt, ...rest } = this.patch;
    // Soft deletes go through DELETE, which records who deleted the row on the server.
    if (deletedAt) {
      if (Object.keys(rest).length) throw new Error("Cannot combine a delete with other changes");
      await Promise.all(ids.map((id) => api.delete(`${TABLES[this.table]}/${id}`)));
      return { data: this.returning ? [] : null, error: null };
    }
    const rows = await Promise.all(ids.map((id) => api.patch<Row>(`${TABLES[this.table]}/${id}`, rest)));
    return this.returning ? this.shape(rows) : { data: null, error: null };
  }
}

class DeleteBuilder extends Builder<null> {
  protected async run() {
    const ids = await this.matchingIds();
    await Promise.all(ids.map((id) => api.delete(`${TABLES[this.table]}/${id}`)));
    return { data: null, error: null };
  }
}

class InsertBuilder extends Builder<any> {
  private returning = false;
  private rows: Row[];
  constructor(table: RecordTableName, rows: Row[]) { super(table); this.rows = rows; }
  /** Columns are ignored: the server returns whole rows. */
  select(_columns?: string) { this.returning = true; return this; }
  protected async run() {
    const created: Row[] = [];
    // Sequential so a failure stops the batch at a known point.
    for (const row of this.rows) created.push(await api.post<Row>(TABLES[this.table], row));
    return this.returning ? this.shape(created) : { data: null, error: null };
  }
}

class UpsertBuilder extends Builder<any> {
  private returning = false;
  private rows: Row[];
  private conflict: string;
  constructor(table: RecordTableName, rows: Row[], conflict: string) { super(table); this.rows = rows; this.conflict = conflict; }
  /** Columns are ignored: the server returns whole rows. */
  select(_columns?: string) { this.returning = true; return this; }
  protected async run() {
    const saved: Row[] = [];
    for (const row of this.rows) {
      const key = row[this.conflict];
      const existing = key == null ? [] : await api.get<Row[]>(listUrl(TABLES[this.table], { [this.conflict]: [key] }, []));
      const { id: _id, created_at: _created, updated_at: _updated, ...patch } = row;
      saved.push(existing[0]
        ? await api.patch<Row>(`${TABLES[this.table]}/${existing[0].id}`, patch)
        : await api.post<Row>(TABLES[this.table], patch));
    }
    return this.returning ? this.shape(saved) : { data: null, error: null };
  }
}

/** Relation names at the top level of a Supabase select ("*, employees(id, branches(name))" → ["employees"]). */
function topLevelRelations(columns: string): string[] {
  const found = new Set<string>();
  let depth = 0;
  let word = "";
  for (const char of columns) {
    if (char === "(") {
      // "alias:table!fk(...)" is requested by alias; "table(...)" by table name.
      if (depth === 0 && word.trim()) found.add(word.includes(":") ? word.split(":")[0].trim() : word.trim().split("!")[0].trim());
      depth += 1;
      word = "";
    } else if (char === ")") {
      depth -= 1;
      word = "";
    } else if (char === ",") {
      word = "";
    } else if (depth === 0) {
      word += char;
    }
  }
  return [...found];
}

export function recordTable(table: RecordTableName) {
  return {
    // Embedded relations (e.g. "*, employees(...), benefit_plans(...)") are requested by name; the server whitelists them.
    select: (columns = "*") => new SelectBuilder(table, topLevelRelations(columns)),
    insert: (rows: Row | Row[]) => new InsertBuilder(table, Array.isArray(rows) ? rows : [rows]),
    update: (patch: Row) => new UpdateBuilder(table, patch),
    delete: () => new DeleteBuilder(table),
    /** Matches on `onConflict` (one column, default id) and updates the first match or creates the row. */
    upsert: (rows: Row | Row[], options?: { onConflict?: string }) =>
      new UpsertBuilder(table, Array.isArray(rows) ? rows : [rows], options?.onConflict || "id"),
  };
}
