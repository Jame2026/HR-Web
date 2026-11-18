import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const createModal = read('../src/features/employees-hr/employees/components/CreateChangeStatusModal.tsx');
const editModal = read('../src/features/employees-hr/employees/components/overview/movements/EditMovementInfoModal.tsx');
const topBar = read('../src/components/layout/TopBar.tsx');

test('create and edit Change Status use the same full-page form shell', () => {
  const shell = 'className="change-status-form fixed top-[calc(5rem+env(safe-area-inset-top,0px))] bottom-0 right-0 z-30 flex flex-col overflow-hidden border-l border-border bg-white font-display text-xs outline-none animate-fullscreen-cover transition-[left] duration-300 ease-in-out"';
  for (const modal of [createModal, editModal]) {
    assert.ok(modal.includes(shell));
    assert.match(modal, /const leftOffset = isMobile \? 0 : \(collapsed \? 64 : 260\)/);
    assert.match(modal, /style=\{\{ left: leftOffset \}\}/);
    assert.match(modal, /max-w-7xl space-y-4/);
  }
  assert.doesNotMatch(editModal, /max-w-4xl max-h-\[94vh\]/);
});

test('Change Status forms start below and remain under the global top bar', () => {
  assert.match(topBar, /sticky top-0 z-40/);
  assert.match(topBar, /min-h-20/);
  for (const modal of [createModal, editModal]) {
    assert.match(modal, /top-\[calc\(5rem\+env\(safe-area-inset-top,0px\)\)\]/);
    assert.match(modal, /right-0 z-30/);
    assert.doesNotMatch(modal, /change-status-form fixed top-0/);
  }
});

test('edit Change Status uses the shared employee summary and internal scrolling', () => {
  assert.match(editModal, /import \{ ChangeStatusEmployeeSummary \}/);
  assert.match(editModal, /<ChangeStatusEmployeeSummary employee=\{employee\} \/>/);
  assert.match(editModal, /<form ref=\{formScrollRef\}/);
  assert.match(editModal, /<ScrollToTopButton scrollContainerRef=\{formScrollRef\} position="absolute" \/>/);
  assert.doesNotMatch(editModal, /EditMovementEmployeeBanner/);
});

test('edit Change Status retains accessible dialog dismissal and body scroll cleanup', () => {
  assert.match(editModal, /role="dialog"/);
  assert.match(editModal, /aria-modal="true"/);
  assert.match(editModal, /aria-labelledby=\{titleId\}/);
  assert.match(editModal, /event\.key === "Escape" && !form\.saving/);
  assert.match(editModal, /body\.style\.overflow = "hidden"/);
  assert.match(editModal, /body\.style\.overflow = previousOverflow/);
});

test('the visual alignment preserves edit initialization, existing attachments, and saving', () => {
  assert.match(editModal, /const form = useEditMovementForm\(/);
  assert.match(editModal, /onSubmit=\{form\.handleSubmit\}/);
  assert.match(editModal, /movement\?\.document_url && !form\.attachmentFile/);
  assert.match(editModal, /disabled=\{form\.saving\}/);
  assert.match(editModal, /<ChangeStatusInfoSection/);
});
