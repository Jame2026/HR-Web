import assert from "node:assert/strict";
import test from "node:test";
import { importTestModules } from "./helpers/employee-import-loader.mjs";
import { zipSync, strToU8 } from "fflate";
const base = "frontend/src/features/employees-hr/employees/";
const load = importTestModules();
const exporter = load(base + "exports/exportEmployeeFormXlsx.ts");
const parser = load(base + "components/import/excelUtils.ts");
const matcher = load(base + "components/import/columnMatcher.ts");
const { validateImportedEmployees } = load(base + "components/import/importValidation.ts");
const { employeeImportPayload } = load(base + "components/import/employeeImportPayload.ts");
const { hydrateFormFromParsedRow, extractParsedRowFromForm } = load(base + "components/import/formHydrator.ts");
const { utils, write } = load("frontend/src/lib/xlsx.ts");

const source = {
  employee_code: "NEW-001", title: "Ms", full_name: "Example Employee", first_name: "Employee", last_name: "Example", kh_name: "សាកល្បង", gender: "Female", date_of_birth: "2000-01-02", is_resident: false,
  phone: "012345678", home_phone: "00123", office_phone: "00456", email: "new@example.test", current_address: "ភ្នំពេញ & <home> #123 &amp;", telegram_username: "sample",
  bank_accounts: [{ payment_method: "Test Bank", account_number: "000123" }, { payment_method: "Other Bank", account_number: "000456" }],
  identifications: [{ identification_type: "Passport", identification_number: "000789", expiration_date: "2030-01-01" }],
  family_members: [{ name: "First Family", date_of_birth: "1970-01-01", tax_filing: false }, { name: "Second Family", date_of_birth: "1975-02-02", tax_filing: true }],
  education_history: [{ institue: "Test Institute", start_date: "2020-01-01", end_date: "2021-01-01" }],
  training_history: [{ institue: "Test Training", start_date: "2022-01-01", end_date: "2022-01-02" }],
  employment_history: [{ company_name: "Former Company", start_date: "2023-01-01", end_date: "2023-12-31", designation: "Former Role", supervisor_name: "Former Manager", rate: 0 }],
  achievement_history: [{ title: "Award title", year_awarded: "2024", organizer_name: "Issuer" }],
  register_nssf: true, nssf_info: { identity_code: "NSSF-TEST", first_name_latin: "NSSF First", last_name_latin: "NSSF Last", monthly_wage_type: "Formula", monthly_wage: "Taxable Salary", seniority_pension_fund: "6" },
  join_date: "2026-11-17", bu_full_name: "Test BU", site: "Test Site", position: "Current Role", employment_type: "Full Time", line_manager: "Current Manager", basic_salary: 500, payroll_structure: "Gross",
  contract_type: "FDC", contract_effective_date: "2026-11-17", contract_rate: 300, contract_rate_after: 0, contract_remark: "Contract remark",
  tax_salary: 450, apply_day_in_month: true, day_in_month_value: "24", apply_working_hours_per_day: true, working_hours_per_day_value: "8",
  rate_items: [{ name: "Position", amount: 25, remark: "" }, { name: "Gasoline", amount: 0, remark: "" }],
};
const branch = { id: "11111111-1111-4111-8111-111111111111", name: "Test BU" };
const site = { id: "22222222-2222-4222-8222-222222222222", name: "Test Site", branch_id: branch.id };
async function parse(bytes) {
  const scan = await parser.scanSpreadsheetFile(new File([bytes], "fixture.xlsx"));
  const mapping = matcher.detectColumnMappings(scan.headers);
  return { ...scan, mapping, rows: parser.transformRowsWithMapping(scan.rawRows, mapping) };
}

test("actual one-row XLSX reads Khmer, grouped records and duplicate labels without data loss", async () => {
  const result = await parse(exporter.buildEmployeeFormXlsx([source]));
  assert.equal(result.headers.length, 108);
  assert.equal(new Set(result.headers).size, 108);
  assert.equal(result.rawRows.length, 1);
  assert.equal(result.rows.length, 1);
  const row = result.rows[0];
  assert.equal(row.isValid, true, row.errors.join(", "));
  assert.equal(row.rowNumber, 3);
  assert.equal(row.title, "Ms");
  assert.equal(row.khName, source.kh_name);
  assert.equal(row.currentAddress, source.current_address);
  assert.equal(row.dob, source.date_of_birth);
  assert.equal(row.joinDate, source.join_date);
  assert.equal(row.contractEndDate, undefined);
  assert.equal(row.employmentType, "Full Time");
  assert.equal(row.position, "Current Role");
  assert.equal(row.reportsTo, "Current Manager");
  assert.equal(row.payrollStructure, "Gross");
  assert.equal(row.basicSalary, 500);
  assert.equal(row.employeeData.contract_rate, 300);
  assert.equal(row.employeeData.contract_rate_after, 0);
  assert.equal(row.employeeData.employment_history[0].rate, 0);
  assert.equal(row.employeeData.family_members.length, 2);
  assert.equal(row.employeeData.family_members[0].date_of_birth, "1970-01-01");
  assert.equal(row.employeeData.family_members[0].tax_filing, false);
  assert.equal(row.employeeData.achievement_history[0].title, "Award title");
  assert.equal(row.employeeData.nssf_info.first_name_latin, "NSSF First");
  assert.equal(row.employeeData.bank_accounts[1].account_number, "000456");
  assert.equal(row.bankName, "Test Bank");
  assert.equal(row.bankAccountNumber, "000123");
});

test("grouped repeatable sections remain one employee through export and import", async () => {
  const multi = {
    ...source,
    bank_accounts: [{ payment_method: "Bank 1", account_number: "001" }, { payment_method: "Bank 2", account_number: "002" }],
    emergency_contacts: [
      { contact_person: "Emergency 1", relationship: "Parent", phone_number: "201" },
      { contact_person: "Emergency 2", relationship: "Sibling", phone_number: "202" },
      { contact_person: "Emergency 3", relationship: "Friend", phone_number: "203" },
    ],
    family_members: [{ name: "Family 1" }, { name: "Family 2", relationship: "Mother" }],
    education_history: [{ institue: "University, Phnom Penh" }, { institue: "School 2" }, { institue: "School 3" }, { institue: "School 4" }],
    training_history: [{ institue: "Training 1" }, { institue: "Training 2" }],
    employment_history: [{ company_name: "Company 1" }, { company_name: "Company 2" }],
    achievement_history: [{ title: "Award 1" }, { title: "Award 2" }, { title: "Award 3" }],
  };
  const result = await parse(exporter.buildEmployeeFormXlsx([multi]));
  assert.equal(result.rawRows.length, 1);
  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0].employeeData.bank_accounts.length, 2);
  assert.equal(result.rows[0].employeeData.emergency_contacts.length, 3);
  assert.equal(result.rows[0].employeeData.family_members.length, 2);
  assert.equal(result.rows[0].employeeData.family_members[0].relationship, "");
  assert.equal(result.rows[0].employeeData.family_members[1].relationship, "Mother");
  assert.equal(result.rows[0].employeeData.education_history.length, 4);
  assert.equal(result.rows[0].employeeData.education_history[0].institue, "University, Phnom Penh");
  assert.equal(result.rows[0].employeeData.training_history.length, 2);
  assert.equal(result.rows[0].employeeData.employment_history.length, 2);
  assert.equal(result.rows[0].employeeData.achievement_history.length, 3);
});

test("save payload preserves nested employee fields and payroll zeroes, with NSSF in hiring_info", async () => {
  const { rows } = await parse(exporter.buildEmployeeFormXlsx([source]));
  const payload = employeeImportPayload(rows[0], [branch], [site], []);
  assert.equal(payload.employee_code, "NEW-001");
  assert.equal(payload.is_resident, false);
  assert.equal(payload.home_phone, "00123");
  assert.equal(payload.contract_rate, 300);
  assert.equal(payload.contract_rate_after, 0);
  assert.equal(payload.tax_salary, 450);
  assert.equal(payload.hiring_info.nssf_info.identity_code, "NSSF-TEST");
  assert.equal(payload.hiring_info.day_in_month_value, "24");
  assert.equal(payload.family_members.length, 2);
  assert.equal(payload.rate_items.find(item => item.name === "Gasoline").amount, 0);
  assert.equal(payload.identifications[0].identification_number, "000789");
  assert.ok(!("nssf_info" in payload));
  const { CreateEmployeeSchema } = load("backend/modules/employees/validators/employee.validator.ts");
  assert.equal(CreateEmployeeSchema.safeParse(JSON.parse(JSON.stringify(payload))).success, true);
  assert.throws(() => employeeImportPayload(rows[0], [], [], []), /Unknown Business Unit/);
});

test("existing IDs and duplicate file IDs are rejected instead of cleared, and new employees remain importable", async () => {
  const { rows } = await parse(exporter.buildEmployeeFormXlsx([source]));
  const checked = validateImportedEmployees([rows[0], { ...rows[0], employeeCode: "NEW-002", phone: "", email: "" }], [{ employee_code: "new-001" }]);
  assert.equal(checked[0].isValid, false);
  assert.ok(checked[0].errors.includes("Employee ID already exists"));
  assert.equal(checked[0].employeeCode, "NEW-001");
  assert.equal(checked[1].isValid, true);
  const duplicates = validateImportedEmployees([rows[0], { ...rows[0], rowNumber: 4 }], []);
  assert.ok(duplicates.every(row => !row.isValid && row.errors.includes("Employee ID is duplicated in this file")));
  const invalidContacts = validateImportedEmployees([{ ...rows[0], email: "invalid@", phone: "not-a-phone" }], []);
  assert.ok(invalidContacts[0].errors.includes("Invalid email address"));
  assert.ok(invalidContacts[0].errors.includes("Invalid phone number"));
});

test("editing an imported row retains histories, NSSF, residency and distinct contract pay", async () => {
  const { rows } = await parse(exporter.buildEmployeeFormXlsx([source]));
  const form = hydrateFormFromParsedRow(rows[0], [branch], [site]);
  assert.equal(form.contract_rate, 300);
  form.home_phone = "00999";
  const edited = extractParsedRowFromForm(form, rows[0].rowNumber);
  assert.equal(edited.employeeData.home_phone, "00999");
  assert.equal(edited.employeeData.family_members.length, 2);
  assert.equal(edited.employeeData.is_resident, false);
  assert.equal(edited.employeeData.nssf_info.identity_code, "NSSF-TEST");
});

test("the original simple XLSX import template and CSV remain supported", async () => {
  const book = utils.book_new();
  utils.book_append_sheet(book, utils.aoa_to_sheet([["Employee ID", "Full Name", "Gender (Male/Female)", "Title (Mr/Mrs/Ms)", "Date of Birth (YYYY-MM-DD)", "Joining Date (YYYY-MM-DD)", "Basic Salary"], ["SIMPLE-1", "Simple Person", "Female", "Ms", "2000-01-02", "2026-11-17", 0]]), "Import");
  const { rows } = await parse(write(book));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].isValid, true);
  assert.equal(rows[0].gender, "Female");
  assert.equal(rows[0].basicSalary, 0);
  const csv = await parse(new TextEncoder().encode('Employee ID,Full Name,Phone Number\nCSV-1,"Example, Person",001234567\n'));
  assert.equal(csv.rows[0].fullName, "Example, Person");
  assert.equal(csv.rows[0].phone, "001234567");
});

test("commit rechecks duplicates before any write and sends only validated payloads", async () => {
  const { rows } = await parse(exporter.buildEmployeeFormXlsx([source]));
  const writes = [];
  let existing = [{ employee_code: "NEW-001" }];
  const api = { get: async path => path.includes("branches") ? [branch] : path.includes("work-locations") ? [site] : existing, post: async (path, body) => { writes.push({ path, body }); return [{}]; } };
  const mockLoad = importTestModules({ "@/shared/lib/apiClient": { api }, "@/lib/audit": { logActivity: async () => {} } });
  const { commitEmployeeImport } = mockLoad(base + "components/import/importActions.ts");
  const args = { validRows: rows, actorName: "Tester", roleName: "Admin", onSuccess: () => {}, onClose: () => {} };
  await assert.rejects(commitEmployeeImport(args), /Import conflicts/);
  assert.equal(writes.length, 0);
  existing = [];
  await commitEmployeeImport(args);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].body.employees[0].family_members.length, 2);
  assert.equal(writes[0].body.employees[0].employee_code, "NEW-001");
});

test("XML reader accepts shared rich text, empty cells, reordered attributes and numeric character entities", async () => {
  const bytes = zipSync({
    "xl/sharedStrings.xml": strToU8('<sst><si/><si><r><t>Shared </t></r><r><t>សាកល្បង</t></r></si></sst>'),
    "xl/worksheets/sheet1.xml": strToU8('<worksheet><sheetData><row r="1"><c s="0" t="s" r="A1"><v>1</v></c><c r="B1"/><c t="inlineStr" s="0" r="C1"><is><r><t xml:space="preserve">&#x1780; &amp; </t></r><r><t>Latin</t></r></is></c><c t="n" r="D1"><v>0</v></c></row></sheetData></worksheet>'),
  });
  const workbook = await load("frontend/src/lib/xlsx-read.ts").read(bytes);
  assert.deepEqual(workbook.Sheets.Sheet1.data[0], ["Shared សាកល្បង", "", "ក & Latin", "0"]);
});

test("legacy 107-column full exports stay section-aware without a personal Title column", async () => {
  const workbook = await load("frontend/src/lib/xlsx-read.ts").read(exporter.buildEmployeeFormXlsx([source]));
  const grid = workbook.Sheets.Sheet1.data.map(row => [...row.slice(0, 2), ...row.slice(3)]);
  const book = utils.book_new();
  utils.book_append_sheet(book, utils.aoa_to_sheet(grid), "Legacy");
  const parsed = await parse(write(book));
  assert.equal(parsed.headers.length, 107);
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0].isValid, true);
  assert.equal(parsed.rows[0].title, "");
  assert.equal(parsed.rows[0].position, "Current Role");
  assert.equal(parsed.rows[0].basicSalary, 500);
});

test("masked pay and invalid calendar dates are not accepted as valid new employees", async () => {
  const parsed = await parse(exporter.buildEmployeeFormXlsx([{ ...source, date_of_birth: "2026-02-31", basic_salary: "*****" }]));
  assert.equal(parsed.rows[0].isValid, false);
  assert.ok(parsed.rows[0].errors.includes("Invalid Date of Birth"));
  assert.ok(parsed.rows[0].errors.includes("Invalid or masked Salary"));
  const { parseSalary } = load(base + "components/import/fieldNormalizer.ts");
  assert.equal(parseSalary("-1,234.50 USD"), -1234.5);
  assert.equal(parseSalary("*****"), null);
});


test("all 108 workbook columns have unique section-aware mapping controls", async () => {
  const result = await parse(exporter.buildEmployeeFormXlsx([source]));
  const { FULL_FORM_FIELDS } = load(base + "components/import/fullFormColumns.ts");
  assert.equal(FULL_FORM_FIELDS.length, 108);
  assert.equal(new Set(FULL_FORM_FIELDS.map(field => field.key)).size, 108);
  assert.equal(new Set(FULL_FORM_FIELDS.map(field => field.category)).size, 17);
  assert.equal(FULL_FORM_FIELDS.filter(field => field.reference).length, 1);
  assert.deepEqual(new Set(Object.values(result.mapping)), new Set(result.headers));
  assert.equal(result.mapping.fullName, "EMPLOYEE INFO / Full Name (EN)");
  assert.equal(result.mapping.firstName, "EMPLOYEE INFO / First Name");
});

test("nested mapping changes and skips control grouped records and saved payload", async () => {
  const result = await parse(exporter.buildEmployeeFormXlsx([source]));
  const { fullFormFieldKey: key } = load(base + "components/import/fullFormColumns.ts");
  const mapping = { ...result.mapping,
    [key("Family Member Info", "Name")]: "",
    [key("Education History Info", "Institute")]: "",
    [key("NSSF Info", "First Name*")]: result.mapping[key("NSSF Info", "Last Name*")],
    [key("Contract Info", "Salary*")]: result.mapping[key("Contract Info", "Salary After Probation*")],
    [key("Rate Item Info", "Position")]: "",
  };
  const row = parser.transformRowsWithMapping(result.rawRows, mapping)[0];
  assert.ok(row.employeeData.family_members.every(member => member.name === ""));
  assert.equal(row.employeeData.education_history[0].institue, "");
  assert.equal(row.employeeData.nssf_info.first_name_latin, "NSSF Last");
  assert.equal(row.employeeData.contract_rate, 0);
  assert.ok(!row.employeeData.rate_items.some(rate => rate.name === "Position"));
  const payload = employeeImportPayload(row, [branch], [site], []);
  assert.equal(payload.hiring_info.nssf_info.first_name_latin, "NSSF Last");
  assert.ok(payload.family_members.every(member => member.name === ""));
});


test("personal and NSSF registration identifiers and dates retain their distinct columns", async () => {
  const result = await parse(exporter.buildEmployeeFormXlsx([source]));
  const rawRows = result.rawRows.map(row => ({ ...row }));
  rawRows[0]["EMPLOYEE INFO / NSSF Number"] = "PERSONAL-NSSF";
  rawRows[0]["NSSF INFO / NSSF Number"] = "REGISTRATION-NSSF";
  rawRows[0]["NSSF INFO / Joining Date"] = "2024-01-02";
  const row = parser.transformRowsWithMapping(rawRows, result.mapping)[0];
  const payload = employeeImportPayload(row, [branch], [site], []);
  assert.equal(payload.nssf_number, "PERSONAL-NSSF");
  assert.equal(payload.hiring_info.nssf_info.identity_code, "REGISTRATION-NSSF");
  assert.equal(payload.hiring_info.nssf_info.joining_date, "2024-01-02");
  assert.equal(row.joinDate, "2026-11-17");
});


test("grouped movement contracts re-import the latest contract while Joining Info stays original", async () => {
  const moved = {
    ...source,
    id: "employee-movements-import",
    employee_movements: [
      {
        id: "join", title: "Join", effective_date: "2020-01-01", created_at: "2020-01-01",
        new_values: { join_date: "2020-01-01", division: "Original Division", basic_salary: 100 },
      },
      {
        id: "movement-1", title: "First Contract", effective_date: "2021-02-01", created_at: "2021-02-01",
        new_values: { contract_type: "UDC", contract_start_date: "2021-02-01", contract_end_date: null, salary: 200, salary_after_contract: 250, contract_remark: "First movement" },
      },
      {
        id: "movement-2", title: "Second Contract", effective_date: "2022-03-01", created_at: "2022-03-01",
        new_values: { contract_type: "FDC", contract_effective_date: "2022-03-01", contract_end_date: "2023-02-28", contract_rate: 300, contract_rate_after: 350, contract_remark: "Second movement" },
      },
    ],
  };
  const result = await parse(exporter.buildEmployeeFormXlsx([moved]));
  const row = result.rows[0];
  assert.equal(row.isValid, true, row.errors.join(", "));
  assert.equal(row.joinDate, "2020-01-01");
  assert.equal(row.division, "Original Division");
  assert.equal(row.basicSalary, 100);
  assert.equal(row.contractType, "FDC");
  assert.equal(row.contractEndDate, "2023-02-28");
  assert.equal(row.employeeData.contract_effective_date, "2022-03-01");
  assert.equal(row.employeeData.contract_rate, 300);
  assert.equal(row.employeeData.contract_rate_after, 350);
  assert.equal(row.employeeData.contract_remark, "Second movement");
});
