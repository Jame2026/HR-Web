import { hasExitStatus } from '../../../services/employee-exit-status.js';

type Employee = {
  first_name: string;
  last_name: string;
  branch_id: string | null;
  status: string;
  join_date: Date;
  employee_exits: { last_working_day: Date; exit_type: string }[];
  employee_movements: { effective_date: Date; previous_values: unknown; new_values: unknown }[];
};

function branch(value: unknown) {
  const id = (value as { branch_id?: unknown } | null)?.branch_id;
  return typeof id === 'string' && id ? id : null;
}

function column(id: string, name: string) {
  const entries = () => [] as { name: string | null; date: string; exitType?: string }[];
  return { id, name, opening: entries(), closing: entries(), joins: entries(), exits: entries(),
    incoming: entries(), outgoing: entries(), missing: 0 };
}

export function calculateTurnover(
  employees: Employee[], branches: { id: string; name: string }[], start: Date, end: Date,
  scope: string | null, canView: (employee: Employee) => boolean,
) {
  const columns = new Map(branches.filter(b => !scope || scope === b.id).map(b => [b.id, column(b.id, b.name)]));
  function get(id: string | null) {
    if (scope && id !== scope) return;
    const key = id ?? 'unassigned';
    if (!columns.has(key)) columns.set(key, column(key, id ? 'Former branch' : 'Unassigned'));
    return columns.get(key)!;
  }

  for (const employee of employees) {
    const join = employee.join_date;
    if (join > end) continue;
    const exit = employee.employee_exits.find(row => row.last_working_day >= join);
    if (exit && exit.last_working_day < start) continue;
    // The first change since opening gives the historical branch, even for later transfers.
    const moves = employee.employee_movements.map(row => ({
      date: row.effective_date, from: branch(row.previous_values), to: branch(row.new_values),
    })).filter(m => m.from && m.to && m.from !== m.to && m.date >= join && m.date >= start);
    let id = moves[0]?.from ?? employee.branch_id;
    if (!exit && hasExitStatus(employee.status)) {
      const bucket = get(id);
      if (bucket) bucket.missing++;
      continue;
    }
    const name = canView(employee) ? [employee.first_name, employee.last_name].join(' ').trim() : null;
    const entry = (date: Date) => ({ name, date: date.toISOString().slice(0, 10) });
    if (join < start) get(id)?.opening.push(entry(start));
    else get(id)?.joins.push(entry(join));
    for (const move of moves) {
      if (move.date > end || (exit && move.date > exit.last_working_day)) break;
      get(id)?.outgoing.push(entry(move.date));
      id = move.to;
      get(id)?.incoming.push(entry(move.date));
    }
    if (exit && exit.last_working_day <= end) {
        get(id)?.exits.push({
            ...entry(exit.last_working_day),
            exitType: name ? exit.exit_type : undefined,
        });
    } else get(id)?.closing.push(entry(end));
  }
  return [...columns.values()];
}
