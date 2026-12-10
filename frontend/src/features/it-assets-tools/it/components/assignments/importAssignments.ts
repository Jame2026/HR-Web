import { downloadXlsx, utils } from '@/lib/xlsx';
import type { AssetBatchAssignment, Employee, ITAsset } from '../../types';

/** Columns of the assignment import file (the template writes them in this order). */
export const ASSIGNMENT_IMPORT_COLUMNS = ['Employee Code', 'Asset Tag ID', 'Assign Date', 'Assign For', 'Return Due Date', 'Remark'] as const;
const ASSIGN_FOR = ['Full Day', 'Half Day', 'Hourly'] as const;
const MAX_ROWS = 100;

export interface AssignmentImportRow {
    line: number;
    employee: Employee;
    asset: ITAsset;
    date: string;
    assignFor: (typeof ASSIGN_FOR)[number];
    toDate: string | null;
    remark: string;
}

const key = (value: unknown) => String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
const ALIASES: Record<string, string> = {
    'employee id': 'employee code', 'staff code': 'employee code', code: 'employee code',
    'asset tag': 'asset tag id', 'tag #': 'asset tag id', tag: 'asset tag id',
    'assign date': 'assign date', date: 'assign date', 'assigned date': 'assign date',
    'return due': 'return due date', 'due date': 'return due date', 'to date': 'return due date',
    note: 'remark', remarks: 'remark',
};
const headerKey = (value: unknown) => ALIASES[key(value)] || key(value);

/** DD-MM-YYYY, DD/MM/YYYY, YYYY-MM-DD or an Excel date number; '' when blank, null when invalid. */
function parseDate(raw: unknown, date1904: boolean): string | null {
    if (raw == null || String(raw).trim() === '') return '';
    const text = String(raw).trim();
    let date = text;
    const dmy = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(text);
    if (dmy) date = `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
    else if (typeof raw === 'number' || /^\d{1,7}(\.\d+)?$/.test(text)) {
        const serial = Number(raw);
        if (!Number.isFinite(serial) || serial < (date1904 ? 0 : 1) || serial > 2958465 || (!date1904 && Math.floor(serial) === 60)) return null;
        const offset = !date1904 && serial < 60 ? serial + 1 : serial;
        date = new Date((date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30)) + Math.floor(offset) * 86_400_000).toISOString().slice(0, 10);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) return null;
    return date;
}

/**
 * Reads assignment rows (employee code + asset tag + dates) and checks them against the loaded
 * employees and assets: every asset must be available (in stock, unassigned) and used once.
 */
export function parseAssignmentImport(data: unknown[][], employees: Employee[], assets: ITAsset[], date1904 = false) {
    const errors: string[] = [];
    const rows: AssignmentImportRow[] = [];
    const headerIndex = data.findIndex((row) => (row || []).map(headerKey).includes('asset tag id'));
    if (headerIndex < 0) return { rows, errors: ['The file needs the template columns: Employee Code, Asset Tag ID, Assign Date.'] };
    const headers = data[headerIndex].map(headerKey);
    for (const column of ['employee code', 'asset tag id', 'assign date'])
        if (!headers.includes(column)) errors.push(`Missing column: ${ASSIGNMENT_IMPORT_COLUMNS.find((name) => key(name) === column)}.`);
    if (errors.length) return { rows, errors };

    const employeesByCode = new Map(employees.filter((employee) => employee.employee_code)
        .map((employee) => [key(employee.employee_code), employee]));
    const assetsByTag = new Map(assets.filter((asset) => asset.asset_tag).map((asset) => [key(asset.asset_tag), asset]));
    const usedAssets = new Set<string>();
    const body = data.slice(headerIndex + 1).map((cells, index) => ({ cells: cells || [], line: headerIndex + index + 2 }))
        .filter(({ cells }) => cells.some((cell) => String(cell ?? '').trim() !== ''));
    if (!body.length) return { rows, errors: ['The file has no assignment rows.'] };
    if (body.length > MAX_ROWS) return { rows, errors: [`Import up to ${MAX_ROWS} rows at a time.`] };

    for (const { cells, line } of body) {
        const value = (column: string) => cells[headers.indexOf(column)];
        const text = (column: string) => String(value(column) ?? '').trim();
        const rowErrors: string[] = [];
        const report = (message: string) => rowErrors.push(`Row ${line}: ${message}`);

        const employee = employeesByCode.get(key(text('employee code')));
        if (!text('employee code')) report('Employee Code is required.');
        else if (!employee) report(`No employee with code "${text('employee code')}" in this business unit.`);

        const asset = assetsByTag.get(key(text('asset tag id')));
        if (!text('asset tag id')) report('Asset Tag ID is required.');
        else if (!asset) report(`No asset with tag "${text('asset tag id')}".`);
        else if (asset.employee_id || asset.status !== 'inventory') report(`Asset "${asset.asset_tag}" is not available to assign.`);
        else if (usedAssets.has(asset.id)) report(`Asset "${asset.asset_tag}" appears more than once.`);

        const date = parseDate(value('assign date'), date1904);
        if (!date) report('Assign Date must be a valid date (DD-MM-YYYY or YYYY-MM-DD).');
        const due = parseDate(value('return due date'), date1904);
        if (due === null) report('Return Due Date must be a valid date, or left blank for Never.');
        else if (due && date && due < date) report('Return Due Date must be on or after the Assign Date.');

        const assignForText = text('assign for');
        const assignFor = assignForText ? ASSIGN_FOR.find((option) => key(option) === key(assignForText)) : 'Full Day';
        if (!assignFor) report('Assign For must be Full Day, Half Day or Hourly.');

        const remark = text('remark') || 'Asset assigned';
        if (remark.length > 2000) report('Remark must be 2000 characters or fewer.');

        if (rowErrors.length || !employee || !asset || !date || due === null || !assignFor) {
            errors.push(...rowErrors);
            continue;
        }
        usedAssets.add(asset.id);
        rows.push({ line, employee, asset, date, assignFor, toDate: due || null, remark });
    }
    return { rows, errors };
}

/** One assign request per employee, as the Assign Asset form sends them. */
export function assignmentBatches(rows: AssignmentImportRow[]): AssetBatchAssignment[] {
    const byEmployee = new Map<string, AssetBatchAssignment>();
    for (const row of rows) {
        const batch = byEmployee.get(row.employee.id) ?? { employee_id: row.employee.id, assignments: [] };
        batch.assignments.push({
            asset_id: row.asset.id,
            date: row.date,
            remark: row.remark,
            assign_for: row.assignFor,
            to_date_never: !row.toDate,
            to_date: row.toDate,
        });
        byEmployee.set(row.employee.id, batch);
    }
    return [...byEmployee.values()];
}

export function downloadAssignmentImportTemplate() {
    const book = utils.book_new();
    const sheet = utils.aoa_to_sheet([[...ASSIGNMENT_IMPORT_COLUMNS]]);
    sheet['!cols'] = ASSIGNMENT_IMPORT_COLUMNS.map((name) => ({ wch: Math.max(18, name.length + 4) }));
    utils.book_append_sheet(book, sheet, 'Assignments');
    const help = utils.aoa_to_sheet([
        ['Column', 'Required', 'How to fill it'],
        ['Employee Code', 'Yes', 'The employee code shown on the employee profile.'],
        ['Asset Tag ID', 'Yes', 'Tag of an available (In Stock, unassigned) asset.'],
        ['Assign Date', 'Yes', 'DD-MM-YYYY or YYYY-MM-DD.'],
        ['Assign For', 'No', 'Full Day, Half Day or Hourly. Blank means Full Day.'],
        ['Return Due Date', 'No', 'DD-MM-YYYY or YYYY-MM-DD. Blank means Never.'],
        ['Remark', 'No', 'Blank means "Asset assigned".'],
    ]);
    help['!cols'] = [{ wch: 18 }, { wch: 10 }, { wch: 56 }];
    utils.book_append_sheet(book, help, 'How to fill');
    downloadXlsx(book, 'asset_assignment_import_template.xlsx');
}
