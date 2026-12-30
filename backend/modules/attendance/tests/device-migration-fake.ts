// In-memory stand-in for the prisma calls the migration services make. It honours where, select, include,
// orderBy and transaction rollback, and throws on anything it does not understand.
type Row = Record<string, any>;
type Args = Record<string, any>;
type Relation = [table: string, localKey: string, foreignKey: string, many?: boolean];

const relations: Record<string, Record<string, Relation>> = {
  device_migration_runs: {
    source_device: ['biometric_devices', 'source_device_id', 'id'],
    target_device: ['biometric_devices', 'target_device_id', 'id'],
    items: ['device_migration_items', 'id', 'run_id', true],
  },
  device_migration_items: {
    run: ['device_migration_runs', 'run_id', 'id'],
    employee: ['employees', 'employee_id', 'id'],
    commands: ['biometric_device_commands', 'id', 'migration_item_id', true],
  },
  biometric_device_commands: { migration_item: ['device_migration_items', 'migration_item_id', 'id'] },
};
const defaults: Record<string, () => Row> = {
  device_migration_runs: () => ({ status: 'collecting', completed_at: null, created_at: new Date(), updated_at: new Date() }),
  device_migration_items: () => ({ status: 'collecting', payload: null, error: null, updated_at: new Date() }),
  biometric_device_commands: () => ({ status: 'pending', return_code: null, completed_at: null, finger_id: null }),
};

export const tables: Record<string, Row[]> = {};
let sequence = 0;
export const rows = (name: string) => (tables[name] ??= []);
export const reset = () => Object.keys(tables).forEach((name) => delete tables[name]);

const related = (name: string, row: Row, key: string) => {
  const [table, local, foreign, many] = relations[name][key];
  const found = rows(table).filter((other) => other[foreign] === row[local]);
  return { table, many, found };
};
const comparable = (value: unknown) => (value instanceof Date ? value.getTime() : value ?? null);

function matches(name: string, row: Row, where: Args = {}): boolean {
  return Object.entries(where).every(([key, wanted]) => {
    if (wanted === undefined) return true;
    if (key === 'OR') return (wanted as Args[]).some((one) => matches(name, row, one));
    if (key === 'device_id_employee_id') return matches(name, row, wanted);
    if (relations[name]?.[key]) {
      const { table, many, found } = related(name, row, key);
      if (many) throw new Error(`Unsupported list filter ${key}`);
      return found.length > 0 && matches(table, found[0], wanted);
    }
    const value = comparable(row[key]);
    if (wanted === null || typeof wanted !== 'object' || wanted instanceof Date) return value === comparable(wanted);
    return Object.entries(wanted).every(([operator, operand]) => {
      if (operator === 'in') return (operand as unknown[]).includes(value);
      if (operator === 'not') return value !== comparable(operand);
      if (operator === 'lte') return value !== null && (value as number) <= (comparable(operand) as number);
      throw new Error(`Unsupported filter ${name}.${key}.${operator}`);
    });
  });
}

function query(name: string, args: Args = {}): Row[] {
  const found = rows(name).filter((row) => matches(name, row, args.where));
  const [field, direction] = Object.entries(args.orderBy ?? {})[0] ?? [];
  if (field) found.sort((a, b) => (a[field] > b[field] ? 1 : a[field] < b[field] ? -1 : 0) * (direction === 'desc' ? -1 : 1));
  return found.slice(0, args.take);
}

function shape(name: string, row: Row, args: Args = {}): Row {
  const picked = args.select ?? args.include;
  const out: Row = args.select ? {} : structuredClone(row);
  for (const [key, spec] of Object.entries<any>(picked ?? {})) {
    if (!relations[name]?.[key]) { out[key] = structuredClone(row[key]); continue; }
    const { table, many, found } = related(name, row, key);
    const nested = spec === true ? {} : spec;
    const list = found.filter((other) => matches(table, other, nested.where));
    const sorted = query(table, { orderBy: nested.orderBy }).filter((other) => list.includes(other));
    out[key] = many ? sorted.map((other) => shape(table, other, nested)) : list[0] ? shape(table, list[0], nested) : null;
  }
  return out;
}

function insert(name: string, data: Row): Row {
  const { items, ...fields } = data;
  const id = name === 'biometric_device_commands' ? BigInt(++sequence) : `${name}-${++sequence}`;
  const row = { id, ...defaults[name]?.(), ...structuredClone(fields) };
  rows(name).push(row);
  for (const item of items?.create ?? []) insert('device_migration_items', { ...item, run_id: row.id });
  return row;
}

function model(name: string) {
  const one = (args: Args) => query(name, args)[0];
  const required = (args: Args) => {
    const row = one(args);
    if (!row) throw new Error(`No ${name} row found`);
    return row;
  };
  return {
    findMany: async (args?: Args) => query(name, args).map((row) => shape(name, row, args)),
    findFirst: async (args: Args) => (one(args) ? shape(name, one(args), args) : null),
    findUnique: async (args: Args) => (one(args) ? shape(name, one(args), args) : null),
    findUniqueOrThrow: async (args: Args) => shape(name, required(args), args),
    count: async (args: Args) => query(name, args).length,
    groupBy: async ({ by, where }: { by: string[]; where: Args }) =>
      [...new Set(query(name, { where }).map((row) => row[by[0]]))].map((value) => ({ [by[0]]: value })),
    create: async (args: Args) => shape(name, insert(name, args.data), args),
    createMany: async ({ data }: { data: Row[] }) => ({ count: data.map((row) => insert(name, row)).length }),
    update: async ({ where, data }: Args) => Object.assign(required({ where }), structuredClone(data)),
    updateMany: async ({ where, data }: Args) => {
      const found = query(name, { where });
      found.forEach((row) => Object.assign(row, structuredClone(data)));
      return { count: found.length };
    },
    deleteMany: async ({ where }: Args) => {
      const found = query(name, { where });
      tables[name] = rows(name).filter((row) => !found.includes(row));
      return { count: found.length };
    },
    upsert: async ({ where, create, update }: Args) => {
      const row = one({ where });
      return row ? Object.assign(row, structuredClone(update)) : insert(name, create);
    },
  };
}

export const db: any = new Proxy({
  $executeRaw: async () => 1,
  $transaction: async (work: (tx: unknown) => unknown) => {
    const before = structuredClone(tables);
    try {
      return await work(db);
    } catch (error) {
      reset();
      Object.assign(tables, before);
      throw error;
    }
  },
} as Record<string, any>, { get: (target, key: string) => target[key] ?? (key === 'then' ? undefined : model(key)) });
