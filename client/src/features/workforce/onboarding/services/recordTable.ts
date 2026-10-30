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
} as const;

export type RecordTableName = keyof typeof TABLES;
type Row = Record<string, any>;
type Result<T> = { data: T; error: { message: string } | null };
type Filters = Record<string, unknown[]>;

const fail = <T,>(err: unknown): Result<T> => ({ data: null as T, error: { message: (err as Error)?.message || "Request failed" } });

function listUrl(base: string, filters: Filters, includeEmployee: boolean) {
  const params = new URLSearchParams();
  for (const [key, values] of Object.entries(filters)) params.set(key, values.map(String).join(","));
  if (includeEmployee) params.set("include", "employee");
  const query = params.toString();
  return query ? `${base}?${query}` : base;
}

abstract class Builder<T> implements PromiseLike<Result<T>> {
  protected filters: Filters = {};
  protected unsupported: string | null = null;
  protected sorts: Array<{ column: string; ascending: boolean }> = [];
  protected max: number | null = null;
  protected mode: "many" | "single" | "maybeSingle" = "many";
  protected table: RecordTableName;
  constructor(table: RecordTableName) { this.table = table; }

  eq(column: string, value: unknown) { this.filters[column] = [value]; return this; }
  in(column: string, values: unknown[]) { this.filters[column] = values; return this; }
  is(column: string, value: null) {
    if (column !== "deleted_at" || value !== null) this.unsupported = `is(${column}) is not supported`;
    return this;
  }
  order(column: string, options?: { ascending?: boolean }) { this.sorts.push({ column, ascending: options?.ascending !== false }); return this; }
  limit(count: number) { this.max = count; return this; }
  single() { this.mode = "single"; return this; }
  maybeSingle() { this.mode = "maybeSingle"; return this; }

  protected shape(rows: Row[]): Result<any> {
    let out = rows;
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
    const rows = await api.get<Row[]>(listUrl(TABLES[this.table], this.filters, false));
    return rows.map((row) => row.id);
  }

  protected abstract run(): Promise<Result<T>>;

  then<A = Result<T>, B = never>(onFulfilled?: ((value: Result<T>) => A | PromiseLike<A>) | null, onRejected?: ((reason: unknown) => B | PromiseLike<B>) | null) {
    const run = this.unsupported ? Promise.resolve(fail<T>(new Error(this.unsupported))) : this.run().catch((err) => fail<T>(err));
    return run.then(onFulfilled, onRejected);
  }
}

class SelectBuilder extends Builder<any> {
  private includeEmployee: boolean;
  constructor(table: RecordTableName, includeEmployee: boolean) { super(table); this.includeEmployee = includeEmployee; }
  protected async run() {
    return this.shape(await api.get<Row[]>(listUrl(TABLES[this.table], this.filters, this.includeEmployee)));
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

export function recordTable(table: RecordTableName) {
  return {
    select: (columns = "*") => new SelectBuilder(table, /\bemployees\s*\(/.test(columns)),
    insert: (rows: Row | Row[]) => new InsertBuilder(table, Array.isArray(rows) ? rows : [rows]),
    update: (patch: Row) => new UpdateBuilder(table, patch),
    delete: () => new DeleteBuilder(table),
  };
}
