import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { createRequire } from "node:module";
import { unzipSync, strFromU8 } from "fflate";
import { Packer } from "docx";

const require = createRequire(import.meta.url);
function loadExportModule(name) {
  const source = readFileSync(new URL(`../src/features/employees-hr/employees/exports/${name}.ts`, import.meta.url), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  new Function("exports", "require", compiled)(exports, (path) => path.endsWith("?url") ? { default: `/fonts/${path.split("/").pop().replace("?url", "")}` } : path.startsWith("./") ? loadExportModule(path.slice(2)) : require(path));
  return exports;
}
const exports = loadExportModule("employeeFormExportData");
const renderers = loadExportModule("exportEmployeeForm");
const referenceSections = ["Employee Info", "Employee Bank Account", "Identification Info", "Current Address Info", "Contact Info", "Emergency Contacts", "Family Member Info", "Education History Info", "Training History Info", "Employment History Info", "Achievement & System Recognition Info", "NSSF Info", "Joining Info", "Contract Info", "Payroll Structure", "Tax Info", "Rate Item Info"];

const form = {
  home_phone: "012 345 678", office_phone: "023 456 789", first_name: "Unsaved name",
  register_nssf: true, join_date: "2026-11-17", nssf_info: { joining_date: "2000-01-01", identity_code: "NSSF-1" },
  family_members: [{ name: "Family one" }, { name: "Family two" }],
  basic_salary: "1200", rate_items: [{ name: "Overtime", rate: 10 }],
  asset_bookings: [{ asset_name: "Laptop", quantity: 0 }], asset_attachments: [],
  personal_attachments: [{ name: "Certificate", url: "https://example.test/file?a=1&b=2" }],
  training_history: [], fringe_benefit: false,
};

test("export snapshot preserves edited contact fields and every nested record without changing the form", () => {
  const original = structuredClone(form);
  const rows = exports.getEmployeeFormExportRows(form);
  const values = Object.fromEntries(rows.map(row => [row.field, row.value]));
  assert.equal(values["Home Phone"], form.home_phone);
  assert.equal(values["Office Phone"], form.office_phone);
  assert.equal(values["First Name"], "Unsaved name");
  assert.equal(values["NSSF Info / Joining Date"], form.join_date);
  assert.equal(values["Family Members 2 / Name"], "Family two");
  assert.equal(values["Asset Bookings 1 / Quantity"], "0");
  assert.equal(values["Personal Attachments 1 / URL"], form.personal_attachments[0].url);
  assert.equal(values["Training History"], "—");
  assert.equal(values["Fringe Benefit"], "No");
  assert.deepEqual(form, original);
});

test("PDF and Word share all workbook sections in reference order, with form-only sections last", () => {
  const sections = exports.getEmployeeFormExportSections(form);
  assert.deepEqual(sections.map(section => section.title), [...referenceSections, "Personal Attachments", "Asset"]);
  const sectionFields = Object.fromEntries(sections.map(section => [section.title, section.rows.map(row => row.field)]));
  assert.ok(sectionFields["Employee Info"].includes("First Name"));
  assert.ok(sectionFields["Family Member Info"].includes("Family Members 2 / Name"));
  assert.ok(sectionFields["Joining Info"].includes("Joining Date"));
  assert.ok(sectionFields["Joining Info"].includes("Salary"));
  assert.ok(sectionFields["Rate Item Info"].includes("Rate Items 1 / Rate"));
  assert.ok(sectionFields.Asset.includes("Asset Bookings 1 / Asset Name"));
});

test("unrecognized future fields remain available in Additional Information", () => {
  const sections = exports.getEmployeeFormExportSections({ ...form, future_field: "Preserved" });
  const additional = sections.find(section => section.title === "Additional Information");
  assert.deepEqual(additional.rows, [{ field: "Future Field", value: "Preserved" }]);
});

test("PDF escapes form content rather than interpreting it as markup", () => {
  assert.equal(exports.escapeEmployeeExportHtml('<script>"A&B"</script>'), "&lt;script&gt;&quot;A&amp;B&quot;&lt;/script&gt;");
});

test("field placement and labels match the reference without depending on form property order", () => {
  const input = { contract_rate: 0, phone: "test-phone", employee_code: "TEST-1", bank_accounts: [{ payment_method: "Test Bank", account_number: "000012" }], identifications: [{ identification_type: "Passport", identification_number: "TEST", expiration_date: "2030-01-01" }], education_history: [{ institue: "Test Institute" }], employment_history: [{ designation: "Tester", rate: 0 }], is_resident: false, tax_salary: 0 };
  const sections = exports.getEmployeeFormExportSections(input);
  assert.deepEqual(sections, exports.getEmployeeFormExportSections(Object.fromEntries(Object.entries(input).reverse())));
  const rows = Object.fromEntries(sections.map(section => [section.title, Object.fromEntries(section.rows.map(row => [row.field, row.value]))]));
  assert.equal(rows["Employee Info"]["Employee ID"], "TEST-1");
  assert.equal(rows["Employee Info"]["Resident Status"], "Non-Resident");
  assert.equal(rows["Employee Bank Account"]["Bank Accounts 1 / Bank Account Number"], "000012");
  assert.equal(rows["Identification Info"]["Identifications 1 / National ID / Passport"], "TEST");
  assert.equal(rows["Education History Info"]["Education History 1 / Institute"], "Test Institute");
  assert.equal(rows["Employment History Info"]["Employment History 1 / Salary"], "0");
  assert.equal(rows["Contract Info"].Salary, "0");
  assert.equal(rows["Tax Info"]["Tax Salary"], "0");
});

test("every current form field has one section owner", () => {
  const { EMPLOYEE_FORM_EXPORT_STRUCTURE: structure } = loadExportModule("employeeFormExportStructure");
  const keys = structure.flatMap(section => section.keys);
  assert.equal(new Set(keys).size, keys.length);
  const source = readFileSync(new URL("../src/features/employees-hr/employees/types.ts", import.meta.url), "utf8");
  const ast = ts.createSourceFile("types.ts", source, ts.ScriptTarget.Latest, true);
  const formType = ast.statements.find(node => ts.isInterfaceDeclaration(node) && node.name.text === "EmployeeFormState");
  for (const field of formType.members) assert.ok(keys.includes(field.name.getText(ast)), `Unassigned field: ${field.name.getText(ast)}`);
});

test("PDF HTML and actual Word document contain the same ordered section headings and edited values", async () => {
  const input = { ...form, full_name: '<Edited & Test>', kh_name: 'សាកល្បង', contract_rate_after: 0 };
  const expectedSections = exports.getEmployeeFormExportSections(input);
  const html = renderers.buildEmployeeFormPdfHtml(input, new Date("2026-01-01T00:00:00Z"));
  const doc = await renderers.buildEmployeeFormWordDocument(input, new Date("2026-01-01T00:00:00Z"));
  const archive = unzipSync(await Packer.toBuffer(doc));
  const xml = strFromU8(archive["word/document.xml"]);
  const htmlHeadings = [...html.matchAll(/<h2>(.*?)<\/h2>/g)].map(match => match[1]);
  const wordHeadings = [...xml.matchAll(/<w:p>.*?<w:pStyle w:val="Heading2"\/>.*?<w:t[^>]*>(.*?)<\/w:t>.*?<\/w:p>/g)].map(match => match[1]);
  const headings = expectedSections.map((section, index) => `${index + 1}. ${section.title.replaceAll("&", "&amp;")}`);
  assert.deepEqual(htmlHeadings, headings);
  assert.deepEqual(wordHeadings, headings);
  for (const content of [html, xml]) {
    assert.ok(content.includes("&lt;Edited &amp; Test&gt;"));
    assert.ok(content.includes("សាកល្បង"));
    assert.ok(content.includes("Family two"));
    assert.ok(content.includes(form.home_phone));
    assert.ok(content.includes("Salary After Probation"));
  }
  assert.ok(xml.includes('w:w="11906"'));
  assert.ok(xml.includes('w:tblHeader'));
  assert.ok(html.includes('font-family:Hanuman'));
  assert.ok(html.includes('hanuman-khmer-400-normal.woff2'));
  assert.ok(html.includes('hanuman-khmer-700-normal.woff2'));
  const styles = strFromU8(archive["word/styles.xml"]);
  assert.ok(styles.includes('w:cs="Hanuman"'));
  assert.ok(styles.includes('w:eastAsia="Hanuman"'));
});
