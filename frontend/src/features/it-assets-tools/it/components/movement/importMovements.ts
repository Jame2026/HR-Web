import { downloadXlsx, utils } from '@/lib/xlsx';
import type { Branch, Employee, ITAsset } from '../../types';
import { key, parseDate } from '../assignments/importAssignments';
import { MOVEMENT_EXPORT_COLUMNS } from './movementExport';

/**
 * Asset Movement import: the same columns as the export. Each row is saved by its Movement:
 * Transfer / a Change Status type → Change Status, Assigned → assign, Returned → return.
 * Registered rows are skipped (the asset already exists). Rows are replayed oldest first.
 */
const MAX_ROWS = 100;

export interface MovementStatusType { id: string; name: string; status?: string }

export interface MovementImportRow {
    line: number;
    kind: 'transfer' | 'assign' | 'return';
    asset: ITAsset;
    date: string;
    movement: string;
    employee?: Employee;
    typeId?: string;
    branch?: Branch;
    site?: string;
    remark: string;
    note: string;
}

// Header names as the export writes them, plus older spellings.
const ALIASES: Record<string, string> = {
    'asset tag id': 'asset tag', tag: 'asset tag',
    'employee code': 'id', 'employee id': 'id', code: 'id',
    'business unit (bu)': 'business unit', bu: 'business unit',
    'date assign': 'assign date', 'date return': 'return date',
    note: 'condition note', 'assign note': 'condition note', 'return note': 'condition note', remarks: 'remark',
};
const header = (value: unknown) => ALIASES[key(value)] || key(value);

/**
 * Reads movement rows and checks them in date order against the assets as they would be after each
 * earlier row (business unit, site, holder), so a file can move, assign and return the same asset.
 */
export function parseMovementImport(
    data: unknown[][],
    options: { employees: Employee[]; assets: ITAsset[]; branches: Branch[]; statusTypes: MovementStatusType[]; date1904?: boolean },
) {
    const errors: string[] = [];
    const rows: MovementImportRow[] = [];
    let skipped = 0;
    const headerIndex = data.findIndex((row) => {
        const names = (row || []).map(header);
        return names.includes('movement') && names.includes('asset tag');
    });
    if (headerIndex < 0) return { rows, errors: ['The file needs the Asset Movement columns: Date, Movement, Asset Tag.'], skipped };
    const headers = data[headerIndex].map(header);
    if (!['date', 'assign date', 'return date'].some((column) => headers.includes(column)))
        return { rows, errors: ['Missing column: Date.'], skipped };

    const employeesByCode = new Map(options.employees.filter((employee) => employee.employee_code)
        .map((employee) => [key(employee.employee_code), employee]));
    const assetsByTag = new Map(options.assets.filter((asset) => asset.asset_tag).map((asset) => [key(asset.asset_tag), asset]));
    const branchesByName = new Map(options.branches.map((branch) => [key(branch.name), branch]));
    const activeTypes = options.statusTypes.filter((type) => !type.status || type.status === 'Active');
    const typesByName = new Map(activeTypes.map((type) => [key(type.name), type]));
    const body = data.slice(headerIndex + 1).map((cells, index) => ({ cells: cells || [], line: headerIndex + index + 2 }))
        .filter(({ cells }) => cells.some((cell) => String(cell ?? '').trim() !== ''));
    if (!body.length) return { rows, errors: ['The file has no movement rows.'], skipped };
    if (body.length > MAX_ROWS) return { rows, errors: [`Import up to ${MAX_ROWS} rows at a time.`], skipped };

    // 1. Read each row on its own.
    const parsed: Array<MovementImportRow & { branchText: string }> = [];
    for (const { cells, line } of body) {
        const value = (column: string) => cells[headers.indexOf(column)];
        const text = (column: string) => headers.includes(column) ? String(value(column) ?? '').trim() : '';
        const report = (message: string) => errors.push(`Row ${line}: ${message}`);
        const movement = text('movement');
        const name = key(movement);
        if (name === 'registered' || name === 'register') { skipped++; continue; }
        const type = typesByName.get(name);
        const kind = name === 'assigned' || name === 'assign' ? 'assign'
            : name === 'returned' || name === 'return' ? 'return'
                : type || name === 'transfer' || name === 'change status' ? 'transfer' : null;
        if (!movement) { report('Movement is required.'); continue; }
        if (!kind) {
            report(`Movement "${movement}" cannot be imported. Use Assigned, Returned or a change status type (${activeTypes.map((item) => item.name).join(', ') || 'none set up'}).`);
            continue;
        }
        const typeId = kind === 'transfer' ? (type || activeTypes.length === 1 ? (type || activeTypes[0]).id : undefined) : undefined;
        if (kind === 'transfer' && !typeId) {
            report(`Movement "${movement}" is not an active change status type. Use one of: ${activeTypes.map((item) => item.name).join(', ') || 'none set up'}.`);
            continue;
        }

        const asset = assetsByTag.get(key(text('asset tag')));
        if (!text('asset tag')) { report('Asset Tag is required.'); continue; }
        if (!asset) { report(`No asset with tag "${text('asset tag')}".`); continue; }

        const fallback = kind === 'assign' ? 'assign date' : kind === 'return' ? 'return date' : 'date';
        const date = parseDate(text('date') ? value('date') : value(fallback), options.date1904 ?? false);
        if (!date) { report('Date must be a valid date (DD-MM-YYYY or YYYY-MM-DD).'); continue; }

        let employee: Employee | undefined;
        if (kind !== 'transfer') {
            employee = employeesByCode.get(key(text('id')));
            if (!text('id')) { report('ID (employee code) is required for Assigned and Returned rows.'); continue; }
            if (!employee) { report(`No employee with ID "${text('id')}".`); continue; }
        }
        const remark = text('remark') || (kind === 'assign' ? 'Asset assigned' : kind === 'return' ? 'Asset returned' : '');
        const note = text('condition note');
        if (remark.length > 2000 || note.length > 2000) { report('Remark and Condition Note must be 2000 characters or fewer.'); continue; }
        parsed.push({
            line, kind, asset, date, movement, employee, typeId, remark, note,
            site: kind === 'transfer' ? text('location') : undefined,
            branchText: kind === 'transfer' ? text('business unit') : '',
        });
    }

    // 2. Replay oldest first. The export lists newest first, so lower rows on the same day are older.
    parsed.sort((a, b) => a.date.localeCompare(b.date) || b.line - a.line);
    const state = new Map<string, { branchId: string | null; site: string; employeeId: string | null; status: string; assignDate: string }>();
    for (const row of parsed) {
        const report = (message: string) => errors.push(`Row ${row.line}: ${message}`);
        const current = state.get(row.asset.id) ?? {
            branchId: row.asset.branch_id, site: row.asset.site || '', employeeId: row.asset.employee_id,
            status: row.asset.status, assignDate: '',
        };
        if (row.kind === 'transfer') {
            const branch = row.branchText ? branchesByName.get(key(row.branchText))
                : options.branches.find((item) => item.id === current.branchId);
            if (!branch) { report(row.branchText ? `No business unit named "${row.branchText}".` : 'Business Unit is required.'); continue; }
            if (!row.site) { report('Location is required for a change status.'); continue; }
            if (branch.id === current.branchId && key(row.site) === key(current.site)) {
                report(`Asset "${row.asset.asset_tag}" is already at ${branch.name} · ${row.site}. Choose a different business unit or location.`);
                continue;
            }
            rows.push({ ...row, branch, site: row.site });
            state.set(row.asset.id, { ...current, branchId: branch.id, site: row.site });
        } else if (row.kind === 'assign') {
            if (current.employeeId || current.status !== 'inventory') {
                report(`Asset "${row.asset.asset_tag}" is not available to assign on ${row.date}.`);
                continue;
            }
            rows.push(row);
            state.set(row.asset.id, { ...current, employeeId: row.employee!.id, status: 'active', assignDate: row.date });
        } else {
            if (current.employeeId !== row.employee!.id) {
                report(`Asset "${row.asset.asset_tag}" is not assigned to employee ${row.employee!.employee_code} on ${row.date}.`);
                continue;
            }
            if (current.assignDate && row.date < current.assignDate) { report('Returned date must be on or after its Assigned date.'); continue; }
            rows.push(row);
            state.set(row.asset.id, { ...current, employeeId: null, status: 'inventory', assignDate: '' });
        }
    }
    // Errors in file order.
    const rowNumber = (message: string) => Number(/^Row (\d+)/.exec(message)?.[1] ?? 0);
    return { rows, errors: errors.sort((a, b) => rowNumber(a) - rowNumber(b)), skipped };
}

export function downloadMovementImportTemplate() {
    const book = utils.book_new();
    const sheet = utils.aoa_to_sheet([[...MOVEMENT_EXPORT_COLUMNS]]);
    sheet['!cols'] = MOVEMENT_EXPORT_COLUMNS.map((name) => ({ wch: Math.max(12, name.length + 4) }));
    utils.book_append_sheet(book, sheet, 'Movements');
    const help = utils.aoa_to_sheet([
        ['Column', 'Required', 'How to fill it'],
        ['Movement', 'Yes', 'Assigned, Returned, or a change status type (e.g. Transfer). Registered rows are skipped.'],
        ['Asset Tag', 'Yes', 'Tag of an existing asset.'],
        ['Date', 'Yes', 'DD-MM-YYYY or YYYY-MM-DD. Rows are saved oldest first.'],
        ['ID', 'Assigned / Returned', 'The employee code (ID). Returned rows must match the employee holding the asset.'],
        ['Business Unit', 'Change status', 'Business unit the asset moves to. Blank keeps its current business unit.'],
        ['Location', 'Change status', 'Site the asset moves to.'],
        ['Remark', 'No', 'Blank means "Asset assigned" / "Asset returned".'],
        ['Condition Note', 'No', 'Assign or return note (not used for a change status).'],
        ['Other columns', 'No', 'No., From, To, Employee Name, Division, Department, Assign Date, Return Date, asset details and Condition are for reading only.'],
    ]);
    help['!cols'] = [{ wch: 16 }, { wch: 20 }, { wch: 90 }];
    utils.book_append_sheet(book, help, 'How to fill');
    downloadXlsx(book, 'asset_movement_import_template.xlsx');
}
