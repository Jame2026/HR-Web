export function assignmentStore(events: () => any[] = () => []) {
    const rows: any[] = [];
    const matches = (row: any, where: any): boolean => Object.entries(where).every(([key, value]) => {
        if (value && typeof value === 'object' && 'not' in value) return row[key] !== (value as any).not;
        return row[key] === value;
    });
    return {
        rows,
        findFirst: async ({ where }: any) => rows.find(row => matches(row, where)) || null,
        findUnique: async ({ where }: any) => rows.find(row => matches(row, where)) || null,
        findMany: async ({ where, include, take }: any) => rows.filter(row => matches(row, where)).slice(0, take ?? rows.length)
            .map(row => include?.assignment_event ? { ...row, assignment_event: events().find(event => event.id === row.assignment_event_id) || null } : row),
        upsert: async ({ where, create, update }: any) => {
            const row = rows.find(row => matches(row, where));
            if (row) { Object.assign(row, update); return row; }
            const created = { assign_note: null, return_note: null, returned_at: null, assigned_at: null,
                assignment_event_id: null, return_event_id: null, assignment_deleted: false, return_deleted: false, ...create };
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
