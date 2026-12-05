export function assignmentStore() {
    const rows: any[] = [];
    const matches = (row: any, where: any) => Object.entries(where).every(([key, value]) => row[key] === value);
    return {
        rows,
        findFirst: async ({ where }: any) => rows.find(row => matches(row, where)) || null,
        upsert: async ({ where, create, update }: any) => {
            const row = rows.find(row => matches(row, where));
            if (row) { Object.assign(row, update); return row; }
            const created = { assign_note: null, return_note: null, ...create };
            rows.push(created);
            return created;
        },
        updateMany: async ({ where, data }: any) => {
            const selected = rows.filter(row => matches(row, where));
            selected.forEach(row => Object.assign(row, data));
            return { count: selected.length };
        },
    };
}
