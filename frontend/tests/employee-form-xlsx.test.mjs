import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve, dirname } from "node:path";
import test from "node:test";
import ts from "typescript";
import { unzipSync, strFromU8 } from "fflate";

const require = createRequire(import.meta.url);
const root = new URL("../src/", import.meta.url);
const template = JSON.parse(readFileSync(new URL("features/employees-hr/employees/exports/templates/employee-form-template.json", root), "utf8"));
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

const form = {
  employee_code: "TEST-001", full_name: "Example Employee", first_name: "Employee", last_name: "Example", kh_name: "សាកល្បង", date_of_birth: "2000-01-02", phone: "001234", home_phone: "005678", is_resident: false,
  bank_accounts: [{ payment_method: "Test Bank", account_number: "000123" }, { payment_method: "Second Bank", account_number: "000456" }],
  identifications: [{ identification_type: "Passport", identification_number: "000789", expiration_date: "2030-01-31" }],
  family_members: [{ name: "Sample Family", date_of_birth: "1990-12-31", tax_filing: false }],
  education_history: [{ institue: "Sample School", start_date: "2020-01-01", end_date: "2021-01-01" }],
  employment_history: [{ company_name: "Sample Company", rate: 0, designation: "Tester", start_date: "2021-01-01", supervisor_phone_number: "000888" }],
  achievement_history: [{ title: "Sample Award", year_awarded: "2024", organizer_name: "Sample Issuer" }],
  register_nssf: true, nssf_info: { identity_code: "TEST-NSSF", joining_date: "1999-01-01", monthly_wage: 300, seniority_pension_fund: 6 },
  join_date: "2026-11-17", division: "Test Division", department: "Test Department", bu_full_name: "Test BU", site: "Test Site", position: "Test Position", line_manager: "Test Manager", working_hour: "8 hours", basic_salary: "350", payroll_structure: "Gross",
  contract_type: "FDC", contract_effective_date: "2026-11-17", contract_rate: 350, contract_rate_after: 0, contract_remark: '<Edited & value>',
  apply_day_in_month: true, day_in_month_value: "24", apply_working_hours_per_day: true, working_hours_per_day_value: "8", tax_salary: "350",
  rate_items: [{ name: "Gasoline", amount: 30 }, { name: "N.OT Allowance", amount: 0 }, { name: "Position", amount: 10 }],
};

function cell(xml, reference) {
  return xml.match(new RegExp(`<c r="${reference}"[^>]*>[\\s\\S]*?<\\/c>`))?.[0] || "";
}

test("106-column mapping places identity, histories, NSSF, joining, contract, payroll and rates in reference cells", () => {
  const original = structuredClone(form);
  const [row, continuation] = data.getEmployeeFormXlsxRows(form);
  assert.equal(row.length, 106);
  assert.equal(continuation.length, 106);
  for (const [index, expected] of [[1, "TEST-001"], [10, "Non-Resident"], [16, "000123"], [18, "000789"], [30, "Sample Family"], [38, "Sample School"], [49, "Sample Company"], [56, 0], [58, "Sample Award"], [64, "Yes"], [65, "TEST-NSSF"], [66, form.join_date], [75, form.join_date], [78, "Test BU"], [83, "Test Manager"], [87, "350"], [88, "Gross"], [89, "FDC"], [91, 350], [92, 0], [94, "24"], [95, "8"], [96, "350"], [97, 30], [104, 0], [105, 10]]) assert.equal(row[index], expected, `Wrong column index ${index}`);
  assert.equal(continuation[1], "TEST-001");
  assert.equal(continuation[15], "Second Bank");
  assert.equal(continuation[16], "000456");
  assert.equal(continuation[87], "", "Salary must not be duplicated on continuation rows");
  assert.deepEqual(form, original);
});

test("XLSX retains header content, merges, fonts, number formats, theme and widths with requested section fills", () => {
  const files = unzipSync(exporter.buildEmployeeFormXlsx([form]));
  const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
  assert.equal(template.headers.length, 106);
  for (const xml of [colors.employeeXlsxHeaderRowsXml, template.columnsXml, colors.employeeXlsxMergesXml]) assert.ok(sheet.includes(xml));
  assert.equal(strFromU8(files["xl/styles.xml"]), colors.employeeXlsxStylesXml);
  assert.equal(strFromU8(files["xl/theme/theme1.xml"]), template.themeXml);
  assert.match(sheet, /dimension ref="A1:DB4"/);
  assert.match(sheet, /ySplit="2"/);
  assert.equal((sheet.match(/<row /g) || []).length, 4);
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
  assert.deepEqual(definitions.slice(0, originals.length).map(match => match[0]), originals.map(match => match[0].replace(/fillId="\d+"/, 'fillId="0"')));
  assert.match(sheet, /<row r="1" ht="32"/);
  assert.match(sheet, /<row r="2" ht="42"/);
  assert.deepEqual([...styles.matchAll(/<name val="([^"]*)"/g)].map(match => match[1]), ["Poppins", "Poppins", "Poppins", "Poppins", "Poppins"]);
  const fonts = [...styles.match(/<fonts\b[^>]*>([\s\S]*?)<\/fonts>/)[1].matchAll(/<font>([\s\S]*?)<\/font>/g)];
  assert.match(fonts[2][1], /<b\s*\/>/);
  const xfs = definitions.map(match => Number(match[0].match(/fillId="(\d+)"/)[1]));
  const starts = [0, 15, 17, 20, 22, 27, 30, 38, 44, 49, 58, 64, 75, 89, 94, 96, 97];
  for (const match of sheet.matchAll(/<c r="([A-Z]+)(\d+)" s="(\d+)"/g)) {
    const column = [...match[1]].reduce((index, letter) => index * 26 + letter.charCodeAt(0) - 64, 0) - 1;
    const section = starts.filter(start => start <= column).length - 1;
    if (Number(match[2]) <= 2) {
      assert.equal(xfs[Number(match[3])], 2 + section % 2, `Wrong header color at ${match[1]}${match[2]}`);
      assert.match(definitions[Number(match[3])][0], /fontId="2"/);
      assert.match(definitions[Number(match[3])][0], /vertical="center"/);
    } else {
      assert.ok(Number(match[3]) < originals.length, `Header style applied to employee data at ${match[1]}${match[2]}`);
      assert.equal(xfs[Number(match[3])], 0, `Background fill on employee data at ${match[1]}${match[2]}`);
    }
  }
  const dateStyle = Number(cell(sheet, "H3").match(/s="(\d+)"/)[1]);
  assert.match(definitions[dateStyle][0], /numFmtId="14"/);
});

test("section titles span their full section, including Employment History and NSSF Registered", () => {
  const sheet = strFromU8(unzipSync(exporter.buildEmployeeFormXlsx([form]))["xl/worksheets/sheet1.xml"]);
  const merges = [...sheet.matchAll(/<mergeCell ref="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(merges, ["A1:O1", "P1:Q1", "R1:T1", "U1:V1", "W1:AA1", "AB1:AD1", "AE1:AL1", "AM1:AR1", "AS1:AW1", "AX1:BF1", "BG1:BL1", "BM1:BW1", "BX1:CK1", "CL1:CP1", "CQ1:CR1", "CT1:DB1"]);
  assert.ok(cell(sheet, "AX1").includes("Employment History Info"));
  assert.ok(cell(sheet, "BM1").includes("NSSF INFO"));
  assert.ok(!cell(sheet, "BN1").includes("NSSF INFO"));
  assert.ok(cell(sheet, "BM2").includes("NSSF Registered"));
});

test("identifiers remain strings, amounts and dates are typed, and text cannot become formulas", () => {
  const files = unzipSync(exporter.buildEmployeeFormXlsx([{ ...form, email: '=HYPERLINK("https://example.test")' }]));
  const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
  assert.match(cell(sheet, "Q3"), /t="inlineStr".*000123/);
  assert.match(cell(sheet, "S3"), /t="inlineStr".*000789/);
  assert.match(cell(sheet, "W3"), /t="inlineStr".*001234/);
  assert.match(cell(sheet, "H3"), /t="n"><v>36527<\/v>/);
  assert.match(cell(sheet, "CO3"), /t="n"><v>0<\/v>/);
  assert.match(cell(sheet, "CJ3"), /t="n"><v>350<\/v>/);
  assert.match(cell(sheet, "CP3"), /&lt;Edited &amp; value&gt;/);
  assert.match(cell(sheet, "Z3"), /t="inlineStr"/);
  assert.ok(!sheet.includes("<f>"));
});

test("directory export includes full salary, DOB, NSSF and identity values even when screen salary visibility is off", async () => {
  let downloaded;
  const directory = loadModule(fileURLToPath(new URL("features/employees-hr/employees/exports/exportEmployeesXLSX.ts", root)), {
    "./employeeFullReportData": { buildEmployeeFullReportData: async () => [{ "Line Manager / Reports To": "Test Manager" }] },
    "./exportEmployeeFormXlsx": { downloadEmployeeFormXlsx: sources => { downloaded = exporter.buildEmployeeFormXlsx(sources); } },
  });
  await directory.exportEmployeesXLSX([form], {}, { showSalary: false });
  const sheet = strFromU8(unzipSync(downloaded)["xl/worksheets/sheet1.xml"]);
  for (const [reference, expected] of [["H3", "36527"], ["O3", "TEST-NSSF"], ["S3", "000789"], ["BE3", "0"], ["BU3", "300"], ["BV3", "6"], ["CJ3", "350"], ["CN3", "350"], ["CO3", "0"], ["CS3", "350"], ["CT3", "30"]]) assert.ok(cell(sheet, reference).includes(expected), `Missing exported value at ${reference}`);
  assert.ok(!sheet.includes("*****"));
});

test("multiple employees and empty exports produce the correct sheet dimensions", () => {
  const populated = strFromU8(unzipSync(exporter.buildEmployeeFormXlsx([form, { employee_code: "TEST-002" }]))["xl/worksheets/sheet1.xml"]);
  assert.match(populated, /dimension ref="A1:DB5"/);
  assert.ok(cell(populated, "B5").includes("TEST-002"));
  assert.match(cell(populated, "A5"), /<v>2<\/v>/);
  const empty = strFromU8(unzipSync(exporter.buildEmployeeFormXlsx([]))["xl/worksheets/sheet1.xml"]);
  assert.match(empty, /dimension ref="A1:DB2"/);
  assert.equal((empty.match(/<row /g) || []).length, 2);
});

test("directory records export NSSF and payroll data stored inside hiring_info", () => {
  const row = data.getEmployeeFormXlsxRows({ ...form, nssf_info: undefined, day_in_month_value: undefined, working_hours_per_day_value: undefined, hiring_info: { nssf_info: form.nssf_info, day_in_month_value: 24, working_hours_per_day_value: 8 } })[0];
  assert.equal(row[65], "TEST-NSSF");
  assert.equal(row[72], 300);
  assert.equal(row[94], 24);
  assert.equal(row[95], 8);
});

test("Excel is connected to both the employee form menu and directory export", () => {
  const menu = readFileSync(new URL("features/employees-hr/employees/components/add-employee/AddEmployeeExportMenu.tsx", root), "utf8");
  const directory = readFileSync(new URL("features/employees-hr/employees/exports/exportEmployeesXLSX.ts", root), "utf8");
  assert.match(menu, /onClick=\{handleExcel\}/);
  assert.match(menu, /downloadEmployeeFormXlsx\(\[form\]/);
  assert.match(directory, /downloadEmployeeFormXlsx\(sources,/);
  assert.doesNotMatch(directory, /options.showSalary === true/);
});
