import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve, dirname } from "node:path";
import test from "node:test";
import ts from "typescript";
import { unzipSync, strFromU8 } from "fflate";

const require = createRequire(import.meta.url);
const root = new URL("../src/", import.meta.url);
function loadModule(path, overrides = {}) {
  if (path instanceof URL) path = fileURLToPath(path);
  if (path.endsWith(".json")) return { default: JSON.parse(readFileSync(path, "utf8")) };
  const source = readFileSync(path, "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  new Function("exports", "require", compiled)(exports, name => {
    if (Object.hasOwn(overrides, name)) return overrides[name];
    if (name.startsWith("@/")) return loadModule(new URL(`${name.slice(2)}.ts`, root));
    if (name.startsWith(".")) return loadModule(resolve(dirname(path), name.endsWith(".json") ? name : `${name}.ts`));
    return require(name);
  });
  return exports;
}
const dataPath = new URL("features/employees-hr/employees/exports/employeeFormXlsxData.ts", root);
const exporterPath = new URL("features/employees-hr/employees/exports/exportEmployeeFormXlsx.ts", root);
// URLs are converted before resolving their relative imports on Windows.
import { fileURLToPath } from "node:url";
const data = loadModule(fileURLToPath(dataPath));
const exporter = loadModule(fileURLToPath(exporterPath));
const colors = loadModule(fileURLToPath(new URL("features/employees-hr/employees/exports/employeeFormXlsxStyles.ts", root)));
const fonts = loadModule(fileURLToPath(new URL("features/employees-hr/employees/exports/employeeExportFonts.ts", root)));

const template = loadModule(fileURLToPath(new URL("features/employees-hr/employees/exports/employeeFormXlsxTemplate.ts", root))).default;

const form = {
  title: "Ms",
  employee_code: "TEST-001", full_name: "Example Employee", first_name: "Employee", last_name: "Example", kh_name: "សាកល្បង", date_of_birth: "2000-01-02", phone: "001234", home_phone: "005678", is_resident: false,
  bank_accounts: [{ payment_method: "Test Bank", account_number: "000123" }, { payment_method: "Second Bank", account_number: "000456" }],
  identifications: [{ identification_type: "Passport", identification_number: "000789", expiration_date: "2030-01-31" }],
  family_members: [{ name: "Sample Family", date_of_birth: "1990-12-31", tax_filing: false }],
  education_history: [{ institue: "Sample School", start_date: "2020-01-01", end_date: "2021-01-01" }],
  employment_history: [{ company_name: "Sample Company", rate: 0, designation: "Tester", start_date: "2021-01-01", supervisor_phone_number: "000888" }],
  achievement_history: [{ title: "Sample Award", year_awarded: "2024", organizer_name: "Sample Issuer" }],
  register_nssf: true, nssf_info: { identity_code: "TEST-NSSF", joining_date: "1999-01-01", monthly_wage: 300, seniority_pension_fund: 6 },
  join_date: "2026-11-17", division: "Test Division", department: "Test Department", bu_full_name: "Test BU", site: "Test Site", position: "Test Position", line_manager: "Test Manager", working_hour: "8 hours", basic_salary: "350", payroll_structure: "Gross",
  contract_type: "FDC", contract_effective_date: "2026-11-17", contract_end_date: "2027-11-16", contract_rate: 350, contract_rate_after: 0, contract_remark: '<Edited & value>',
  apply_day_in_month: true, day_in_month_value: "24", apply_working_hours_per_day: true, working_hours_per_day_value: "8", tax_salary: "350",
  rate_items: [{ name: "Gasoline", amount: 30 }, { name: "N.OT Allowance", amount: 0 }, { name: "Position", amount: 10 }],
};

function cell(xml, reference) {
  return xml.match(new RegExp(`<c r="${reference}"[^>]*>[\\s\\S]*?<\\/c>`))?.[0] || "";
}

test("108-column mapping places identity, histories, NSSF, joining, contract, payroll and rates in reference cells", () => {
  const input = { ...form, working_hour: "8:00 AM - 5:00 PM (44 hrs/wk)" };
  const original = structuredClone(input);
  const rows = data.getEmployeeFormXlsxRows(input);
  const [row] = rows;
  assert.equal(rows.length, 1);
  assert.equal(row.length, 108);
  assert.equal(row[2], "Ms");
  assert.equal(row[3], "Example Employee");
  for (const [index, expected] of [[1, "TEST-001"], [11, "Non-Resident"], [16, "1. Test Bank\n2. Second Bank"], [17, "1. 000123\n2. 000456"], [19, "000789"], [31, "Sample Family"], [39, "Sample School"], [50, "Sample Company"], [57, 0], [59, "Sample Award"], [65, "Yes"], [66, "TEST-NSSF"], [67, form.join_date], [76, form.join_date], [79, "Test BU"], [84, "Test Manager"], [88, "350"], [89, "Gross"], [90, "FDC"], [92, form.contract_end_date], [93, 350], [94, 0], [96, "24"], [97, "8"], [98, "350"], [99, 30], [106, 0], [107, 10]]) assert.equal(row[index], expected, `Wrong column index ${index}`);
  assert.equal(row[87], "8:00 AM - 5:00 PM");
  assert.deepEqual(input, original);
});

test("one employee always produces one worksheet row", () => {
  const sheet = strFromU8(unzipSync(exporter.buildEmployeeFormXlsx([form]))["xl/worksheets/sheet1.xml"]);
  assert.equal((sheet.match(/<row /g) || []).length, 3);
  assert.ok(cell(sheet, "Q3").includes("1. Test Bank\n2. Second Bank"));
  assert.ok(cell(sheet, "R3").includes("1. 000123\n2. 000456"));
  assert.match(sheet, /<row r="3" ht="56" customHeight="1">/);
  assert.equal(cell(sheet, "A4"), "");
});

test("all repeatable records stay grouped inside their existing section cells", () => {
  const repeated = {
    employee_code: "MULTI-001",
    full_name: "Multiple Records",
    bank_accounts: [
      { payment_method: "Bank 1", account_number: "001" },
      { payment_method: "Bank 2", account_number: "002" },
    ],
    identifications: [
      { identification_type: "ID 1", identification_number: "101" },
      { identification_type: "ID 2", identification_number: "102" },
    ],
    emergency_contacts: [
      { contact_person: "Emergency 1", relationship: "Parent", phone_number: "201" },
      { contact_person: "Emergency 2", relationship: "Sibling", phone_number: "202" },
      { contact_person: "Emergency 3", relationship: "Friend", phone_number: "203" },
    ],
    family_members: [
      { name: "Family 1" },
      { name: "Family 2", relationship: "Mother" },
    ],
    education_history: [
      { institue: "University, Phnom Penh" },
      { institue: "School 2" },
      { institue: "School 3" },
      { institue: "School 4" },
    ],
    training_history: [{ institue: "Training 1" }, { institue: "Training 2" }],
    employment_history: [{ company_name: "Company 1" }, { company_name: "Company 2" }],
    achievement_history: [{ title: "Award 1" }, { title: "Award 2" }, { title: "Award 3" }],
  };
  const rows = data.getEmployeeFormXlsxRows(repeated);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].length, 108);
  assert.equal(rows[0][39], "1. University, Phnom Penh\n2. School 2\n3. School 3\n4. School 4");
  assert.equal(rows[0][28], "1. Emergency 1\n2. Emergency 2\n3. Emergency 3");
  assert.equal(rows[0][31], "1. Family 1\n2. Family 2");
  assert.equal(rows[0][32], "1. —\n2. Mother", "A numbered placeholder keeps grouped fields aligned by record");
  assert.equal(rows[0][59], "1. Award 1\n2. Award 2\n3. Award 3");
});

test("XLSX retains header content, merges, fonts, number formats, theme and widths with requested section fills", () => {
  const files = unzipSync(exporter.buildEmployeeFormXlsx([form]));
  const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
  assert.equal(template.headers.length, 108);
  assert.deepEqual(template.headers.slice(90, 96), ["Contract Type*", "Effective Date*", "End Date", "Salary*", "Salary After Probation*", "Remark"]);
  assert.deepEqual(template.headers.slice(0, 5), ["No.", "Employee ID", "Title", "Full Name (EN)", "First Name"]);
  for (const xml of [colors.employeeXlsxHeaderRowsXml, template.columnsXml, colors.employeeXlsxMergesXml]) assert.ok(sheet.includes(xml));
  assert.equal(strFromU8(files["xl/styles.xml"]), colors.employeeXlsxStylesXml);
  assert.equal(strFromU8(files["xl/theme/theme1.xml"]), template.themeXml);
  assert.match(sheet, /dimension ref="A1:DD3"/);
  assert.match(sheet, /ySplit="2"/);
  assert.equal((sheet.match(/<row /g) || []).length, 3);
  assert.ok(!files["xl/sharedStrings.xml"], "Reference employee data must not remain in shared strings");
  assert.ok(!Object.keys(files).some(path => /docProps|externalLinks/.test(path)));
});

test("polished headers use only F2F2F2 and DAE9F8 while all data cells have no fill", () => {
  const files = unzipSync(exporter.buildEmployeeFormXlsx([form]));
  const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
  const styles = strFromU8(files["xl/styles.xml"]);
  const fills = styles.match(/<fills\b[^>]*>([\s\S]*?)<\/fills>/)[1];
  assert.deepEqual([...fills.matchAll(/fgColor rgb="([^"]+)"/g)].map(match => match[1]), ["FFF2F2F2", "FFDAE9F8"]);
  const definitions = [...styles.match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/)[1].matchAll(/<xf\b[^>]*\/>|<xf\b[^>]*>[\s\S]*?<\/xf>/g)];
  const originals = [...template.stylesXml.match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/)[1].matchAll(/<xf\b[^>]*\/>|<xf\b[^>]*>[\s\S]*?<\/xf>/g)];
  definitions.forEach((definition, index) => {
    if (index >= originals.length && index < originals.length * 2) assert.match(definition[0], /horizontal="center" vertical="center" wrapText="1" shrinkToFit="0"/);
    else assert.match(definition[0], /horizontal="center" vertical="center" wrapText="0" shrinkToFit="1"/);
    if (index < originals.length) assert.equal(definition[0].match(/numFmtId="\d+"/)[0], originals[index][0].match(/numFmtId="\d+"/)[0].replace('numFmtId="14"', 'numFmtId="164"'));
  });
  assert.match(sheet, /<row r="1" ht="32"/);
  assert.match(sheet, /<row r="2" ht="42"/);
  assert.deepEqual([...styles.matchAll(/<name val="([^"]*)"/g)].map(match => match[1]), ["Poppins", "Poppins", "Poppins", "Poppins", "Poppins"]);
  const fonts = [...styles.match(/<fonts\b[^>]*>([\s\S]*?)<\/fonts>/)[1].matchAll(/<font>([\s\S]*?)<\/font>/g)];
  assert.match(fonts[2][1], /<b\s*\/>/);
  const xfs = definitions.map(match => Number(match[0].match(/fillId="(\d+)"/)[1]));
  const borders = [...styles.match(/<borders\b[^>]*>([\s\S]*?)<\/borders>/)[1].matchAll(/<border>[\s\S]*?<\/border>/g)];
  const headerBorderId = borders.length - 1;
  for (const side of ["left", "right", "top", "bottom"]) assert.ok(borders[headerBorderId][0].includes(`<${side} style="thin">`));
  const starts = [0, 16, 18, 21, 23, 28, 31, 39, 45, 50, 59, 65, 76, 90, 96, 98, 99];
  for (const match of sheet.matchAll(/<c r="([A-Z]+)(\d+)" s="(\d+)"/g)) {
    const column = [...match[1]].reduce((index, letter) => index * 26 + letter.charCodeAt(0) - 64, 0) - 1;
    const section = starts.filter(start => start <= column).length - 1;
    if (Number(match[2]) <= 2) {
      assert.equal(xfs[Number(match[3])], 2 + section % 2, `Wrong header color at ${match[1]}${match[2]}`);
      assert.match(definitions[Number(match[3])][0], /fontId="2"/);
      assert.match(definitions[Number(match[3])][0], /vertical="center"/);
      assert.ok(definitions[Number(match[3])][0].includes(`borderId="${headerBorderId}"`));
      assert.match(definitions[Number(match[3])][0], /applyBorder="1"/);
    } else {
      assert.ok(Number(match[3]) < originals.length * 2, `Header style applied to employee data at ${match[1]}${match[2]}`);
      assert.equal(xfs[Number(match[3])], 0, `Background fill on employee data at ${match[1]}${match[2]}`);
    }
  }
  const dateStyle = Number(cell(sheet, "I3").match(/s="(\d+)"/)[1]);
  assert.match(definitions[dateStyle][0], /numFmtId="164"/);
  const repeatedStyle = Number(cell(sheet, "Q3").match(/s="(\d+)"/)[1]);
  assert.match(definitions[repeatedStyle][0], /wrapText="1"/);
});

test("section titles span their full section, including Employment History and NSSF Registered", () => {
  const sheet = strFromU8(unzipSync(exporter.buildEmployeeFormXlsx([form]))["xl/worksheets/sheet1.xml"]);
  const merges = [...sheet.matchAll(/<mergeCell ref="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(merges, ["A1:P1", "Q1:R1", "S1:U1", "V1:W1", "X1:AB1", "AC1:AE1", "AF1:AM1", "AN1:AS1", "AT1:AX1", "AY1:BG1", "BH1:BM1", "BN1:BX1", "BY1:CL1", "CM1:CR1", "CS1:CT1", "CV1:DD1"]);
  assert.ok(cell(sheet, "AY1").includes("Employment History Info"));
  assert.ok(cell(sheet, "BN1").includes("NSSF INFO"));
  assert.ok(!cell(sheet, "BO1").includes("NSSF INFO"));
  assert.ok(cell(sheet, "BN2").includes("NSSF Registered"));
});

test("identifiers remain strings, amounts and dates are typed, and text cannot become formulas", () => {
  const files = unzipSync(exporter.buildEmployeeFormXlsx([{ ...form, email: '=HYPERLINK("https://example.test")' }]));
  const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
  assert.match(cell(sheet, "R3"), /t="inlineStr".*000123/);
  assert.match(cell(sheet, "T3"), /t="inlineStr".*000789/);
  assert.match(cell(sheet, "X3"), /t="inlineStr".*001234/);
  assert.match(cell(sheet, "I3"), /t="n"><v>36527<\/v>/);
  assert.match(cell(sheet, "CQ3"), /t="n"><v>0<\/v>/);
  assert.match(cell(sheet, "CO3"), /t="n"><v>46707<\/v>/);
  assert.match(cell(sheet, "CK3"), /t="n"><v>350<\/v>/);
  assert.match(cell(sheet, "CR3"), /&lt;Edited &amp; value&gt;/);
  assert.match(cell(sheet, "AA3"), /t="inlineStr"/);
  assert.ok(!sheet.includes("<f>"));
});

test("every employee date column uses numeric DD/MM/YYYY dates or grouped DD/MM/YYYY text", () => {
  const input = {
    ...form,
    join_date: "2026-11-19",
    contract_effective_date: "2026-11-19",
    family_members: [...form.family_members, { name: "Second Family", date_of_birth: "1991-01-01" }],
    education_history: [...form.education_history, { institue: "Second School", start_date: "2020-02-01", end_date: "2021-02-01" }],
    training_history: [
      { institue: "Sample Training", start_date: "2022-02-01", end_date: "2022-02-02" },
      { institue: "Second Training", start_date: "2022-03-01", end_date: "2022-03-02" },
    ],
    employment_history: [
      { ...form.employment_history[0], end_date: "2022-01-01" },
      { company_name: "Second Company", start_date: "2022-02-01", end_date: "2022-03-01" },
    ],
  };
  const files = unzipSync(exporter.buildEmployeeFormXlsx([input]));
  const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
  const styles = strFromU8(files["xl/styles.xml"]);
  assert.match(styles, /<numFmts count="1"><numFmt numFmtId="164" formatCode="dd\/mm\/yyyy"\/><\/numFmts>/);
  const definitions = [...styles.match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/)[1].matchAll(/<xf\b[^>]*\/>|<xf\b[^>]*>[\s\S]*?<\/xf>/g)];
  const columnName = index => index < 26 ? String.fromCharCode(65 + index) : columnName(Math.floor(index / 26) - 1) + String.fromCharCode(65 + index % 26);
  const groupedColumns = new Set([33, 42, 43, 47, 48, 51, 52]);
  for (const column of data.EMPLOYEE_XLSX_DATE_COLUMNS) {
    const reference = `${columnName(column)}3`;
    const xml = cell(sheet, reference);
    assert.ok(xml, `Missing date cell ${reference}`);
    if (groupedColumns.has(column)) {
      assert.match(xml, /t="inlineStr"/);
      assert.match(xml, /\d{2}\/\d{2}\/\d{4}/);
      assert.doesNotMatch(xml, /\d{4}-\d{2}-\d{2}/);
    } else {
      assert.match(xml, /t="n"><v>\d+<\/v>/, `${reference} must be a numeric Excel date`);
      const style = Number(xml.match(/s="(\d+)"/)[1]);
      assert.match(definitions[style][0], /numFmtId="164"/, `${reference} must display as DD/MM/YYYY`);
    }
  }
  assert.match(cell(sheet, "CN3"), /t="n"><v>46345<\/v>/, "19/11/2026 must use the correct Excel date number");
});

test("directory export includes full salary, DOB, NSSF and identity values even when screen salary visibility is off", async () => {
  let downloaded;
  const directory = loadModule(fileURLToPath(new URL("features/employees-hr/employees/exports/exportEmployeesXLSX.ts", root)), {
    "./employeeFullReportData": { buildEmployeeFullReportData: async () => [{ "Line Manager / Reports To": "Test Manager" }] },
    "./exportEmployeeFormXlsx": { downloadEmployeeFormXlsx: sources => { downloaded = exporter.buildEmployeeFormXlsx(sources); } },
    "@/features/employees-hr/status-changes/services/movementService": { fetchAllMovements: async () => [] },
  });
  await directory.exportEmployeesXLSX([form], {}, { showSalary: false });
  const sheet = strFromU8(unzipSync(downloaded)["xl/worksheets/sheet1.xml"]);
  for (const [reference, expected] of [["I3", "36527"], ["P3", "TEST-NSSF"], ["T3", "000789"], ["BF3", "0"], ["BV3", "300"], ["BW3", "6"], ["CK3", "350"], ["CP3", "350"], ["CQ3", "0"], ["CU3", "350"], ["CV3", "30"]]) assert.ok(cell(sheet, reference).includes(expected), `Missing exported value at ${reference}`);
  assert.ok(!sheet.includes("*****"));
});

test("multiple employees and empty exports produce the correct sheet dimensions", () => {
  const populated = strFromU8(unzipSync(exporter.buildEmployeeFormXlsx([form, { employee_code: "TEST-002" }]))["xl/worksheets/sheet1.xml"]);
  assert.match(populated, /dimension ref="A1:DD4"/);
  assert.ok(cell(populated, "B4").includes("TEST-002"));
  assert.match(cell(populated, "A4"), /<v>2<\/v>/);
  const empty = strFromU8(unzipSync(exporter.buildEmployeeFormXlsx([]))["xl/worksheets/sheet1.xml"]);
  assert.match(empty, /dimension ref="A1:DD2"/);
  assert.equal((empty.match(/<row /g) || []).length, 2);
});

test("directory records export NSSF and payroll data stored inside hiring_info", () => {
  const row = data.getEmployeeFormXlsxRows({ ...form, nssf_info: undefined, day_in_month_value: undefined, working_hours_per_day_value: undefined, hiring_info: { nssf_info: form.nssf_info, day_in_month_value: 24, working_hours_per_day_value: 8 } })[0];
  assert.equal(row[66], "TEST-NSSF");
  assert.equal(row[73], 300);
  assert.equal(row[96], 24);
  assert.equal(row[97], 8);
});

test("Excel is connected to both the employee form menu and directory export", () => {
  const menu = readFileSync(new URL("features/employees-hr/employees/components/add-employee/AddEmployeeExportMenu.tsx", root), "utf8");
  const directory = readFileSync(new URL("features/employees-hr/employees/exports/exportEmployeesXLSX.ts", root), "utf8");
  assert.match(menu, /onClick=\{handleExcel\}/);
  assert.match(menu, /downloadEmployeeFormXlsx\(\[source\]/);
  assert.match(directory, /downloadEmployeeFormXlsx\(sources,/);
  assert.doesNotMatch(directory, /options.showSalary === true/);
});

test("Khmer uses Battambang when available, otherwise Hanuman, while mixed Latin text stays Poppins", () => {
  assert.equal(fonts.resolveEmployeeKhmerFont(() => true), "Khmer OS Battambang");
  assert.equal(fonts.resolveEmployeeKhmerFont(() => false), "Hanuman");
  const input = { ...form, kh_name: "សាកល្បង", current_address: "Phnom Penh / ភ្នំពេញ & <test>" };
  for (const khmerFont of ["Khmer OS Battambang", "Hanuman"]) {
    const sheet = strFromU8(unzipSync(exporter.buildEmployeeFormXlsx([input], khmerFont))["xl/worksheets/sheet1.xml"]);
    assert.ok(cell(sheet, "G3").includes(`<rFont val="${khmerFont}"/>`));
    assert.ok(cell(sheet, "G3").includes("សាកល្បង"));
    const address = cell(sheet, "V3");
    assert.ok(address.includes('<rFont val="Poppins"/>'));
    assert.ok(address.includes(`<rFont val="${khmerFont}"/>`));
    assert.ok(address.includes("&amp; &lt;test&gt;"));
    const runs = fonts.employeeExportTextRuns(input.current_address, khmerFont);
    assert.equal(runs.map(run => run.text).join(""), input.current_address);
    assert.match(cell(sheet, "I3"), /t="n"><v>36527<\/v>/);
  }
});


test("Joining Info keeps the Join snapshot and Contract Info groups every movement in existing columns", () => {
  const input = {
    ...form,
    id: "employee-movements-1",
    division: "Current Division",
    department: "Current Department",
    contract_type: "CURRENT",
    contract_effective_date: "2026-01-01",
    contract_end_date: "2026-12-31",
    employee_movements: [
      {
        id: "movement-2", employee_id: "employee-movements-1", title: "Second Contract", movement_type: "change_contract",
        effective_date: "2022-03-01", created_at: "2022-03-01T00:00:00Z", new_values: {
          contract_type: "FDC", contract_effective_date: "2022-03-01", contract_end_date: "2023-02-28",
          contract_rate: 300, contract_rate_after: 350, contract_remark: "Second movement",
        },
      },
      {
        id: "join", employee_id: "employee-movements-1", title: "Join", movement_type: "change_contract",
        effective_date: "2020-01-01", created_at: "2020-01-01T00:00:00Z", new_values: {
          join_date: "2020-01-01", division: "Original Division", department: "Original Department",
          bu_full_name: "Original BU", site: "Original Site", position: "Original Position",
          employment_type: "Original Type", employee_level: "Original Level", line_manager: "Original Manager",
          head_of_department: "Original Head", basic_salary: 100, payroll_structure: "Original Payroll",
          contract_type: "Original Contract",
        },
      },
      {
        id: "movement-1", employee_id: "employee-movements-1", title: "First Contract", movement_type: "change_contract",
        effective_date: "2021-02-01", created_at: "2021-02-01T00:00:00Z", new_values: {
          contract_type: "UDC", contract_start_date: "2021-02-01", contract_end_date: null,
          salary: 200, salary_after_contract: 250, contract_remark: "First movement",
        },
      },
    ],
  };
  const original = structuredClone(input);
  const [row] = data.getEmployeeFormXlsxRows(input);

  assert.equal(row.length, 108);
  assert.equal(row[76], "2020-01-01");
  assert.equal(row[77], "Original Division");
  assert.equal(row[78], "Original Department");
  assert.equal(row[79], "Original BU");
  assert.equal(row[80], "Original Site");
  assert.equal(row[81], "Original Position");
  assert.equal(row[82], "Original Type");
  assert.equal(row[83], "Original Level");
  assert.equal(row[84], "Original Manager");
  assert.equal(row[85], "Original Head");
  assert.equal(row[88], 100);
  assert.equal(row[89], "Original Payroll");
  assert.equal(row[90], "1. UDC\n2. FDC");
  assert.equal(row[91], "1. 2021-02-01\n2. 2022-03-01");
  assert.equal(row[92], "1. Ongoing\n2. 2023-02-28");
  assert.equal(row[93], "1. 200\n2. 300");
  assert.equal(row[94], "1. 250\n2. 350");
  assert.equal(row[95], "1. First movement\n2. Second movement");
  assert.ok(!row[90].includes("Original Contract"));
  assert.deepEqual(input, original);
});

test("Joining Info follows the latest applied change status while the joining date stays original", () => {
  const input = {
    ...form,
    id: "employee-applied-1",
    division: "Current Division",
    department: "Current Department",
    position: "Current Position",
    join_date: "2020-01-01",
    employee_movements: [
      {
        id: "join", employee_id: "employee-applied-1", title: "Join", movement_type: "change_contract",
        effective_date: "2020-01-01", created_at: "2020-01-01T00:00:00Z", new_values: {
          join_date: "2020-01-01", division: "Joined Division", department: "Joined Department",
          bu_full_name: "Joined BU", site: "Joined Site", position: "Joined Position",
          employment_type: "Joined Type", employee_level: "Joined Level", line_manager: "Joined Manager",
          head_of_department: "Joined Head", basic_salary: 100, payroll_structure: "Joined Payroll",
        },
      },
      {
        id: "older", employee_id: "employee-applied-1", title: "Promotion", movement_type: "promote",
        effective_date: "2023-01-01", created_at: "2023-01-01T00:00:00Z", application_status: "applied",
        new_values: { department: "Older Department", position: "Older Position" },
      },
      {
        id: "newest", employee_id: "employee-applied-1", title: "Transfer", movement_type: "transfer",
        effective_date: "2024-06-01", created_at: "2024-06-01T00:00:00Z", application_status: "applied",
        new_values: {
          division: "Newest Division", department: "Newest Department", bu_full_name: "Newest BU",
          site: "Newest Site", position: "Newest Position", employment_type: "Newest Type",
          employee_level: "Newest Level", line_manager: "Newest Manager", head_of_department: "Newest Head",
          basic_salary: 750, payroll_structure: "Newest Payroll",
        },
      },
      {
        id: "future", employee_id: "employee-applied-1", title: "Transfer", movement_type: "transfer",
        effective_date: "2999-01-01", created_at: "2026-01-01T00:00:00Z", application_status: "applied",
        new_values: { position: "Future Position", department: "Future Department" },
      },
      {
        id: "pending", employee_id: "employee-applied-1", title: "Salary Adjustment", movement_type: "salary_adjustment",
        effective_date: "2025-01-01", created_at: "2025-01-01T00:00:00Z", application_status: "pending",
        new_values: { position: "Pending Position", basic_salary: 9999 },
      },
      {
        id: "blocked", employee_id: "employee-applied-1", title: "Demote", movement_type: "demote",
        effective_date: "2025-02-01", created_at: "2025-02-01T00:00:00Z", application_status: "blocked",
        new_values: { position: "Blocked Position" },
      },
    ],
  };
  const original = structuredClone(input);
  const [row] = data.getEmployeeFormXlsxRows(input);

  assert.equal(row[76], "2020-01-01", "joining date never moves to a change status");
  assert.equal(row[77], "Newest Division");
  assert.equal(row[78], "Newest Department");
  assert.equal(row[79], "Newest BU");
  assert.equal(row[80], "Newest Site");
  assert.equal(row[81], "Newest Position");
  assert.equal(row[82], "Newest Type");
  assert.equal(row[83], "Newest Level");
  assert.equal(row[84], "Newest Manager");
  assert.equal(row[85], "Newest Head");
  assert.equal(row[88], 750);
  assert.equal(row[89], "Newest Payroll");
  for (const stale of ["Joined Division", "Joined Department", "Joined BU", "Joined Site", "Joined Position", "Future Position", "Future Department", "Pending Position", "Blocked Position", "Older Department", "Current Department"]) {
    assert.ok(!row.includes(stale), `Joining Info must not show ${stale}`);
  }
  assert.deepEqual(input, original);
});

test("joining date falls back to the latest applied movement only when the Join record has none", () => {
  const base = { ...form, id: "employee-fallback-1", join_date: undefined, start_date: undefined };
  const [withJoinDate] = data.getEmployeeFormXlsxRows({
    ...base,
    employee_movements: [
      { id: "join", employee_id: "employee-fallback-1", title: "Join", effective_date: "2020-01-01", created_at: "2020-01-01T00:00:00Z", new_values: {} },
      { id: "applied", employee_id: "employee-fallback-1", title: "Transfer", effective_date: "2024-06-01", created_at: "2024-06-01T00:00:00Z", application_status: "applied", new_values: { department: "Applied Department" } },
    ],
  });
  assert.equal(withJoinDate[76], "2020-01-01", "the Join record keeps precedence for the joining date");

  const [withoutJoinDate] = data.getEmployeeFormXlsxRows({
    ...base,
    employee_movements: [
      { id: "applied", employee_id: "employee-fallback-1", title: "Transfer", effective_date: "2024-06-01", created_at: "2024-06-01T00:00:00Z", application_status: "applied", new_values: { join_date: "2024-06-01", department: "Applied Department" } },
    ],
  });
  assert.equal(withoutJoinDate[76], "2024-06-01");
  assert.equal(withoutJoinDate[78], "Applied Department");
});

test("directory export attaches all movements before building the unchanged workbook", async () => {
  let downloaded;
  const movements = [
    { id: "join", employee_id: form.id, title: "Join", effective_date: "2020-01-01", created_at: "2020-01-01", new_values: { division: "Original Division" } },
    { id: "movement-1", employee_id: form.id, title: "First Contract", effective_date: "2021-02-01", created_at: "2021-02-01", new_values: { contract_type: "UDC", contract_end_date: null } },
    { id: "movement-2", employee_id: form.id, title: "Second Contract", effective_date: "2022-03-01", created_at: "2022-03-01", new_values: { contract_type: "FDC", contract_end_date: "2023-02-28" } },
  ];
  const directory = loadModule(fileURLToPath(new URL("features/employees-hr/employees/exports/exportEmployeesXLSX.ts", root)), {
    "./employeeFullReportData": { buildEmployeeFullReportData: async () => [{ "Line Manager / Reports To": "Test Manager" }] },
    "./exportEmployeeFormXlsx": { downloadEmployeeFormXlsx: sources => { downloaded = sources; } },
    "@/features/employees-hr/status-changes/services/movementService": { fetchAllMovements: async () => movements },
  });
  await directory.exportEmployeesXLSX([form]);
  assert.equal(downloaded.length, 1);
  assert.deepEqual(downloaded[0].employee_movements.map(movement => movement.id), ["join", "movement-1", "movement-2"]);
  const sheet = strFromU8(unzipSync(exporter.buildEmployeeFormXlsx(downloaded))["xl/worksheets/sheet1.xml"]);
  assert.ok(cell(sheet, "CM3").includes("1. UDC\n2. FDC"));
  assert.ok(cell(sheet, "CO3").includes("1. Ongoing\n2. 28/02/2023"));
});
