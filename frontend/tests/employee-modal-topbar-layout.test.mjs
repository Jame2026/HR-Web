import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const employeeModal = read('../src/features/employees-hr/employees/components/AddEmployeeModal.tsx');
const topBar = read('../src/components/layout/TopBar.tsx');

test('shared Add and Edit Employee form starts below the global top bar', () => {
  assert.match(topBar, /sticky top-0 z-40/);
  assert.match(topBar, /min-h-20/);
  assert.match(employeeModal, /fixed top-\[calc\(5rem\+env\(safe-area-inset-top,0px\)\)\] bottom-0 right-0 z-30/);
  assert.doesNotMatch(employeeModal, /fixed top-0 bottom-0 right-0 z-\[60\]/);
});

test('employee header offset preserves the editor header, scrolling, and submission', () => {
  assert.match(employeeModal, /import \{ createPortal \} from "react-dom"/);
  assert.match(employeeModal, /createPortal\(modalContent, document\.body\)/);
  assert.match(employeeModal, /<AddEmployeeHeader/);
  assert.match(employeeModal, /const leftOffset = isMobile \? 0 : \(collapsed \? SIDEBAR_WIDTH\.collapsed : SIDEBAR_WIDTH\.expanded\)/);
  assert.match(employeeModal, /window\.innerWidth < SIDEBAR_BREAKPOINT/);
  assert.match(employeeModal, /<form ref=\{formScrollRef\} onSubmit=\{onSubmit\}/);
  assert.match(employeeModal, /<ScrollToTopButton scrollContainerRef=\{formScrollRef\} position="absolute" \/>/);
});
