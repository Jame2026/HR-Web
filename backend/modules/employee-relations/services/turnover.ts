import type { Prisma } from '@prisma/client';
import { hasExitStatus } from '../../../services/employee-exit-status.js';
import { ValidationError } from '../../../utils/http-error.js';

type Employee = {
    first_name: string;
    last_name: string;
    branch_id: string | null;
    status: string;
    position?: string | null;
    role?: string | null;
    department?: string | null;
    division?: string | null;
    site?: string | null;
    work_locations?: { name: string } | null;
    contract_rate?: Prisma.Decimal | null;
    contract_rate_currency?: string | null;
    basic_salary?: Prisma.Decimal | null;
    allowance?: string | null;
    join_date: Date;
    employee_exits: { last_working_day: Date; exit_type: string }[];
    employee_movements: { effective_date: Date; previous_values: unknown; new_values: unknown }[];
};

// The profile stores allowance as free text. Never interpret a note as a zero or partial amount.
function payDetails(employee: Employee) {
    const salary = employee.contract_rate ?? employee.basic_salary;
    const allowance = employee.allowance?.trim() || null;
    const numeric = !allowance || /^[+-]?\d+(?:\.\d+)?$/.test(allowance);
    return {
        salary: salary?.toFixed(2) ?? null,
        currency: employee.contract_rate_currency,
        allowance,
        amount: salary && numeric ? salary.plus(allowance ?? 0).toFixed(2) : null,
    };
}

// Profile data is current, while the event date and branch come from report history.
function profileDetails(employee: Employee, includePay: boolean) {
    return {
        position: employee.position || employee.role,
        department: employee.department,
        division: employee.division,
        site: employee.work_locations?.name || employee.site,
        joinDate: employee.join_date.toISOString().slice(0, 10),
        pay: includePay ? payDetails(employee) : undefined,
    };
}

type Entry = {
    name: string | null;
    date: string;
    profile?: ReturnType<typeof profileDetails>;
    exitType?: string;
    isNewJoin?: boolean;
    isTransferIn?: boolean;
    fromBranch?: string;
    toBranch?: string;
};
type Branch = { id: string; name: string };
type Transfer = { date: Date; from: string; to: string };

/** Cover the whole month, including dates still ahead in the current one. Both bounds are inclusive. Prisma represents date-only fields at UTC midnight. */
export function reportPeriod(requested: unknown, today: string) {
    const current = today.slice(0, 7);
    const month = requested ?? current;
    if (typeof month !== 'string' || !/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month) || month > current) {
        throw new ValidationError('Select a current or past month');
    }

    const start = new Date(month + '-01');
    const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0));
    return { month, start, end };
}

function branchId(snapshot: unknown) {
    if (!snapshot || typeof snapshot !== 'object' || !('branch_id' in snapshot)) return null;
    return typeof snapshot.branch_id === 'string' ? snapshot.branch_id : null;
}

/** Same-branch changes and incomplete snapshots cannot establish a transfer. */
function branchTransfers(employee: Employee, start: Date): Transfer[] {
    const transfers: Transfer[] = [];
    for (const movement of employee.employee_movements) {
        const date = movement.effective_date;
        if (date < start || date < employee.join_date) continue;
        const from = branchId(movement.previous_values);
        const to = branchId(movement.new_values);
        if (from && to && from !== to) transfers.push({ date, from, to });
    }
    return transfers;
}

function createColumn(id: string, name: string) {
    const entries = (): Entry[] => [];
    return {
        id,
        name,
        opening: entries(),
        closing: entries(),
        joins: entries(),
        exits: entries(),
        incoming: entries(),
        outgoing: entries(),
        missing: 0,
    };
}

/** Scope every event independently. A transfer can cross the viewer's branch boundary. */
function reportColumns(branches: Branch[], scope: string | null) {
    const columns = new Map<string, ReturnType<typeof createColumn>>();
    for (const { id, name } of branches) {
        if (!scope || scope === id) columns.set(id, createColumn(id, name));
    }

    function forBranch(id: string | null) {
        if (scope && id !== scope) return;
        const key = id ?? 'unassigned';
        const existing = columns.get(key);
        if (existing) return existing;

        // Preserve historical counts if a branch is no longer in the directory.
        const column = createColumn(key, id ? 'Former branch' : 'Unassigned');
        columns.set(key, column);
        return column;
    }
    return { forBranch, columns };
}

/**
 * Process one employment period per profile. Exits and applied movements arrive
 * oldest first. A person can join, transfer and exit within the same month.
 */
export function calculateTurnover(
    employees: Employee[],
    branches: Branch[],
    start: Date,
    end: Date,
    scope: string | null,
    canView: (employee: Employee) => boolean,
    canViewPay: (employee: Employee) => boolean = () => false,
) {
    const { columns, forBranch } = reportColumns(branches, scope);
    const branchNames = new Map(branches.map(({ id, name }) => [id, name]));
    const branchName = (id: string) => branchNames.get(id) ?? 'Former branch';
    for (const employee of employees) {
        const join = employee.join_date;
        if (join > end) continue;
        const exit = employee.employee_exits.find((row) => row.last_working_day >= join);
        if (exit && exit.last_working_day < start) continue;

        // Even a transfer after month-end reveals the employee's previous branch.
        const transfers = branchTransfers(employee, start);
        let currentBranch = forBranch(transfers[0]?.from ?? employee.branch_id);
        if (!exit && hasExitStatus(employee.status)) {
            // No reliable exit date. Track the exclusion for exports without inventing a date.
            if (currentBranch) currentBranch.missing++;
            continue;
        }

        const name = canView(employee) ? [employee.last_name, employee.first_name].join(' ').trim() : null;
        const profile = name ? profileDetails(employee, canViewPay(employee)) : undefined;
        const entry = (date: Date): Entry => ({ name, profile, date: date.toISOString().slice(0, 10) });
        if (join < start) currentBranch?.opening.push(entry(start));
        else currentBranch?.joins.push(entry(join));

        // A transfer on the last working day precedes the exit in the receiving branch.
        let transferredIn = false;
        for (const transfer of transfers) {
            if (transfer.date > end || (exit && transfer.date > exit.last_working_day)) break;
            // The other branch may be outside the viewer's scope, so restricted entries omit both.
            const moved = (): Entry => ({
                ...entry(transfer.date),
                fromBranch: name ? branchName(transfer.from) : undefined,
                toBranch: name ? branchName(transfer.to) : undefined,
            });
            currentBranch?.outgoing.push(moved());
            currentBranch = forBranch(transfer.to);
            transferredIn = true;
            currentBranch?.incoming.push(moved());
        }

        if (exit && exit.last_working_day <= end) {
            currentBranch?.exits.push({
                ...entry(exit.last_working_day),
                exitType: name ? exit.exit_type : undefined,
            });
        } else {
            // A branch transfer alone does not make an existing employee a new hire.
            const closing = entry(end);
            if (name && join >= start) closing.isNewJoin = true;
            if (name && transferredIn) closing.isTransferIn = true;
            currentBranch?.closing.push(closing);
        }
    }
    return [...columns.values()];
}
