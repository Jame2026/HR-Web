import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const featurePath = new URL("../src/features/employees-hr/status-changes/", import.meta.url);

const readFeatureFile = (relativePath) =>
  readFile(new URL(relativePath, featurePath), "utf8");

test("change status record table shows a Head of Div. / Depart. column", async () => {
  const [table, row] = await Promise.all([
    readFeatureFile("components/MovementsTableView.tsx"),
    readFeatureFile("components/MovementsTableRow.tsx"),
  ]);

  assert.match(table, /\$ui\("Head of Div\. \/ Depart\."\)/);
  assert.match(row, /head_of_department/);
  assert.match(row, /\{headOfDepartment\}/);
});

test("change status exports include the Head of Div. / Depart. column", async () => {
  const [xlsx, pdf] = await Promise.all([
    readFeatureFile("exports/exportMovementsXLSX.ts"),
    readFeatureFile("exports/exportMovementsPDF.ts"),
  ]);

  assert.match(xlsx, /"Head of Div\. \/ Depart\.": headOfDepartment/);
  assert.match(xlsx, /"Head of Div\. \/ Depart\.": "—"/);
  assert.match(pdf, /<th>Head of Div\. \/ Depart\.<\/th>/);
  assert.match(pdf, /<td>\$\{headOfDepartment\}<\/td>/);
});
