import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const source = readFileSync(new URL('../src/features/employees-hr/employees/components/ImportEmployeesModal.tsx', import.meta.url), 'utf8');

test('import modal portals outside transformed page containers', () => {
  assert.match(source, /import \{ createPortal \} from "react-dom"/);
  assert.match(source, /return createPortal\(/);
  assert.match(source, /document\.body/);
});

test('backdrop and dialog cover the dynamic application viewport', () => {
  assert.match(source, /fixed inset-0 z-\[80\]/);
  assert.match(source, /max-h-\[94dvh\]/);
  assert.match(source, /overflow-y-auto flex-1 min-h-0/);
  assert.match(source, /aria-modal="true"/);
});

test('existing import workflow remains connected', () => {
  for (const workflow of ['ImportDropzone', 'ImportColumnMapper', 'ImportPreviewTable', 'ImportRowEditModal', 'commitEmployeeImport']) {
    assert.match(source, new RegExp(workflow));
  }
});
