import { downloadXlsx, utils } from '@/lib/xlsx';
import type { AssetBatchAssignment, AssetBatchReturn, Employee, ITAsset } from '../../types';
import { WARRANTY_MONTHS_HEADER } from '../../warrantyDates';

/**
 * Columns of the Asset Assignment export, in order. The import template is the same file, so an
 * exported sheet can be imported again. Import reads ID, Asset Tag, Date Assign, Assign For,
 * Return Due Date, Remark and Assign Note; the other columns are for reading only.
 */
export const ASSIGNMENT_COLUMNS = ['No.', 'ID', 'Employee Name', 'Division', 'Department', 'Business Unit', 'Location',
    'Date Assign', 'Assign For', 'Return Due Date', 'Asset Model', 'Specs', 'Asset Tag', 'Use For',
    'Serial Number', 'Asset Cost', 'Purchase Date', WARRANTY_MONTHS_HEADER, 'Condition', 'Remark', 'Assign Note', 'Assignment Status'] as const;
/** Same layout for the Return Asset export: Date Assign (for reading) then Date Return, without the assignment-only columns. */
export const RETURN_COLUMNS = ASSIGNMENT_COLUMNS
    .filter((column) => column !== 'Assign For' && column !== 'Return Due Date')
    .flatMap((column) =>
        column === 'Date Assign' ? ['Date Assign', 'Date Return']
            : column === 'Assign Note' ? ['Return Note']
                : column === 'Assignment Status' ? ['Return Status'] : [column]);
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
    assignNote: string;
}

// Underscores count as spaces, so older exports (employee_code, asset_tag) import too.
export const key = (value: unknown) => String(value ?? '').trim().toLowerCase().replace(/[\s_]+/g, ' ');
const ALIASES: Record<string, string> = {
    id: 'employee code', 'employee id': 'employee code', 'staff code': 'employee code', code: 'employee code',
    'asset tag': 'asset tag id', 'tag #': 'asset tag id', tag: 'asset tag id',
    'date assign': 'assign date', date: 'assign date', 'assigned date': 'assign date', 'assign_date': 'assign date',
    'assign_note': 'assign note', 'verification note': 'assign note',
    'date return': 'return date', 'returned date': 'return date',
    'return due': 'return due date', 'due date': 'return due date', 'to date': 'return due date',
    note: 'remark', remarks: 'remark',
};
const headerKey = (value: unknown) => ALIASES[key(value)] || key(value);

/** DD-MM-YYYY, DD/MM/YYYY, YYYY-MM-DD or an Excel date number; '' when blank, null when invalid. */
export function parseDate(raw: unknown, date1904: boolean): string | null {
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
    if (headerIndex < 0) return { rows, errors: ['The file needs the template columns: ID, Asset Tag, Date Assign.'] };
    const headers = data[headerIndex].map(headerKey);
    const required: Array<[string, string]> = [['employee code', 'ID'], ['asset tag id', 'Asset Tag'], ['assign date', 'Date Assign']];
    for (const [column, label] of required) if (!headers.includes(column)) errors.push(`Missing column: ${label}.`);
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
        if (!text('employee code')) report('ID (employee code) is required.');
        else if (!employee) report(`No employee with ID "${text('employee code')}" in this business unit.`);

        const asset = assetsByTag.get(key(text('asset tag id')));
        if (!text('asset tag id')) report('Asset Tag is required.');
        else if (!asset) report(`No asset with tag "${text('asset tag id')}".`);
        else if (asset.employee_id || asset.status !== 'inventory') report(`Asset "${asset.asset_tag}" is not available to assign.`);
        else if (usedAssets.has(asset.id)) report(`Asset "${asset.asset_tag}" appears more than once.`);

        const date = parseDate(value('assign date'), date1904);
        if (!date) report('Date Assign must be a valid date (DD-MM-YYYY or YYYY-MM-DD).');
        // "Never" (as exported) is the same as a blank Return Due Date.
        const due = key(text('return due date')) === 'never' ? '' : parseDate(value('return due date'), date1904);
        if (due === null) report('Return Due Date must be a valid date, Never, or left blank.');
        else if (due && date && due < date) report('Return Due Date must be on or after Date Assign.');

        const assignForText = text('assign for');
        const assignFor = assignForText ? ASSIGN_FOR.find((option) => key(option) === key(assignForText)) : 'Full Day';
        if (!assignFor) report('Assign For must be Full Day, Half Day or Hourly.');

        const remark = text('remark') || 'Asset assigned';
        if (remark.length > 2000) report('Remark must be 2000 characters or fewer.');
        const assignNote = text('assign note');
        if (assignNote.length > 2000) report('Assign Note must be 2000 characters or fewer.');

        if (rowErrors.length || !employee || !asset || !date || due === null || !assignFor) {
            errors.push(...rowErrors);
            continue;
        }
        usedAssets.add(asset.id);
        rows.push({ line, employee, asset, date, assignFor, toDate: due || null, remark, assignNote });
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
            ...(row.assignNote ? { assign_note: row.assignNote } : {}),
        });
        byEmployee.set(row.employee.id, batch);
    }
    return [...byEmployee.values()];
}

export function downloadAssignmentImportTemplate() {
    const book = utils.book_new();
    const sheet = utils.aoa_to_sheet([[...ASSIGNMENT_COLUMNS]]);
    sheet['!cols'] = ASSIGNMENT_COLUMNS.map((name) => ({ wch: Math.max(12, name.length + 4) }));
    utils.book_append_sheet(book, sheet, 'Assignments');
    const help = utils.aoa_to_sheet([
        ['Column', 'Required', 'How to fill it'],
        ['ID', 'Yes', 'The employee code (ID) shown on the employee profile.'],
        ['Asset Tag', 'Yes', 'Tag of an available (In Stock, unassigned) asset.'],
        ['Date Assign', 'Yes', 'DD-MM-YYYY or YYYY-MM-DD.'],
        ['Remark', 'No', 'Blank means "Asset assigned".'],
        ['Assign Note', 'No', 'Condition or handover note.'],
        ['Assign For', 'No', 'Full Day, Half Day or Hourly. Blank means Full Day.'],
        ['Return Due Date', 'No', 'DD-MM-YYYY, YYYY-MM-DD or Never. Blank means Never.'],
        ['Other columns', 'No', 'No., Employee Name, Division, Department, Business Unit, Location, Asset Model, Specs, Use For, Serial Number, Asset Cost, Purchase Date, Condition and Assignment Status are for reading only; they are not imported.'],
    ]);
    help['!cols'] = [{ wch: 18 }, { wch: 10 }, { wch: 90 }];
    utils.book_append_sheet(book, help, 'How to fill');
    downloadXlsx(book, 'asset_assignment_import_template.xlsx');
}

export interface ReturnImportRow {
    line: number;
    employee: Employee;
    asset: ITAsset;
    date: string;
    remark: string;
    returnNote: string;
    /** The open assignment being closed, so the server can check nothing changed in between. */
    assignmentId: string | null;
}

/**
 * Reads return rows (employee code + asset tag + return date). Each asset must be assigned to that
 * employee right now, appear once, and be returned on or after the day it was assigned.
 */
export function parseReturnImport(
    data: unknown[][],
    employees: Employee[],
    assets: ITAsset[],
    /** The current assignment of an asset: its id and assign date. */
    currentAssignment: (assetId: string) => { id?: string; date?: string } | undefined,
    date1904 = false,
) {
    const errors: string[] = [];
    const rows: ReturnImportRow[] = [];
    const headerIndex = data.findIndex((row) => (row || []).map(headerKey).includes('asset tag id'));
    if (headerIndex < 0) return { rows, errors: ['The file needs the template columns: ID, Asset Tag, Date Return.'] };
    const headers = data[headerIndex].map(headerKey);
    // Older exports call the date column just "date".
    const dateColumn = headers.includes('return date') ? 'return date' : 'assign date';
    const required: Array<[string, string]> = [['employee code', 'ID'], ['asset tag id', 'Asset Tag'], [dateColumn, 'Date Return']];
    for (const [column, label] of required) if (!headers.includes(column)) errors.push(`Missing column: ${label}.`);
    if (errors.length) return { rows, errors };

    const employeesByCode = new Map(employees.filter((employee) => employee.employee_code)
        .map((employee) => [key(employee.employee_code), employee]));
    const assetsByTag = new Map(assets.filter((asset) => asset.asset_tag).map((asset) => [key(asset.asset_tag), asset]));
    const usedAssets = new Set<string>();
    const body = data.slice(headerIndex + 1).map((cells, index) => ({ cells: cells || [], line: headerIndex + index + 2 }))
        .filter(({ cells }) => cells.some((cell) => String(cell ?? '').trim() !== ''));
    if (!body.length) return { rows, errors: ['The file has no return rows.'] };
    if (body.length > MAX_ROWS) return { rows, errors: [`Import up to ${MAX_ROWS} rows at a time.`] };

    for (const { cells, line } of body) {
        const value = (column: string) => cells[headers.indexOf(column)];
        const text = (column: string) => String(value(column) ?? '').trim();
        const rowErrors: string[] = [];
        const report = (message: string) => rowErrors.push(`Row ${line}: ${message}`);

        const employee = employeesByCode.get(key(text('employee code')));
        if (!text('employee code')) report('ID (employee code) is required.');
        else if (!employee) report(`No employee with ID "${text('employee code')}" in this business unit.`);

        const asset = assetsByTag.get(key(text('asset tag id')));
        if (!text('asset tag id')) report('Asset Tag is required.');
        else if (!asset) report(`No asset with tag "${text('asset tag id')}".`);
        else if (!asset.employee_id) report(`Asset "${asset.asset_tag}" is not assigned, so it cannot be returned.`);
        else if (employee && asset.employee_id !== employee.id) report(`Asset "${asset.asset_tag}" is not assigned to employee ${text('employee code')}.`);
        else if (usedAssets.has(asset.id)) report(`Asset "${asset.asset_tag}" appears more than once.`);

        const date = parseDate(value(dateColumn), date1904);
        const assignment = asset ? currentAssignment(asset.id) : undefined;
        if (!date) report('Date Return must be a valid date (DD-MM-YYYY or YYYY-MM-DD).');
        else if (assignment?.date && date < assignment.date.slice(0, 10)) report('Date Return must be on or after the assign date.');

        const remark = text('remark') || 'Asset returned';
        if (remark.length > 2000) report('Remark must be 2000 characters or fewer.');
        const returnNote = text('return note');
        if (returnNote.length > 2000) report('Return Note must be 2000 characters or fewer.');

        if (rowErrors.length || !employee || !asset || !date) {
            errors.push(...rowErrors);
            continue;
        }
        usedAssets.add(asset.id);
        rows.push({ line, employee, asset, date, remark, returnNote, assignmentId: assignment?.id ?? null });
    }
    return { rows, errors };
}

/** One return request per employee, return date and remark (the API takes one of each per request). */
export function returnBatches(rows: ReturnImportRow[]): AssetBatchReturn[] {
    const batches = new Map<string, AssetBatchReturn>();
    for (const row of rows) {
        const id = JSON.stringify([row.employee.id, row.date, row.remark]);
        const batch = batches.get(id) ?? { employee_id: row.employee.id, date: row.date, remark: row.remark, assets: [] };
        batch.assets.push({
            asset_id: row.asset.id,
            expected_assignment_id: row.assignmentId,
            ...(row.returnNote ? { return_note: row.returnNote } : {}),
        });
        batches.set(id, batch);
    }
    return [...batches.values()];
}

export function downloadReturnImportTemplate() {
    const book = utils.book_new();
    const sheet = utils.aoa_to_sheet([[...RETURN_COLUMNS]]);
    sheet['!cols'] = RETURN_COLUMNS.map((name) => ({ wch: Math.max(12, name.length + 4) }));
    utils.book_append_sheet(book, sheet, 'Returns');
    const help = utils.aoa_to_sheet([
        ['Column', 'Required', 'How to fill it'],
        ['ID', 'Yes', 'The employee code (ID) of the employee returning the asset.'],
        ['Asset Tag', 'Yes', 'Tag of an asset currently assigned to that employee.'],
        ['Date Return', 'Yes', 'DD-MM-YYYY or YYYY-MM-DD; on or after the assign date.'],
        ['Remark', 'No', 'Blank means "Asset returned".'],
        ['Return Note', 'No', 'Condition of the asset when it came back.'],
        ['Other columns', 'No', 'No., Employee Name, Division, Department, Business Unit, Location, Date Assign, Asset Model, Specs, Use For, Serial Number, Asset Cost, Purchase Date, Condition and Return Status are for reading only; they are not imported.'],
    ]);
    help['!cols'] = [{ wch: 18 }, { wch: 10 }, { wch: 90 }];
    utils.book_append_sheet(book, help, 'How to fill');
    downloadXlsx(book, 'asset_return_import_template.xlsx');
}
