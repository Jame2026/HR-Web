import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const modal = read('src/features/notifications-announcements/announcements/components/AnnouncementComposerModal.tsx');
const branch = read('src/features/notifications-announcements/announcements/components/AnnouncementBranchScopePicker.tsx');
const editor = read('src/features/notifications-announcements/announcements/components/AnnouncementContentEditor.tsx');

test('composer modal matches the spacious reference and has an accessible dialog name', () => {
  assert.match(modal, /max-w-4xl/);
  assert.match(modal, /max-h-\[92vh\]/);
  assert.match(modal, /role="dialog"/);
  assert.match(modal, /aria-labelledby="announcement-composer-title"/);
  assert.match(modal, /aria-label=\{\$ui\("Close announcement composer"\)\}/);
  assert.doesNotMatch(modal, /bg-gradient-to-r/);
});

test('composer and preview remain connected with accessible selected states', () => {
  assert.match(modal, /setComposerMode\("write"\)/);
  assert.match(modal, /setComposerMode\("preview"\)/);
  assert.match(modal, /aria-pressed=\{composerMode === "write"\}/);
  assert.match(modal, /aria-pressed=\{composerMode === "preview"\}/);
  assert.match(modal, /<AnnouncementCardPreview form=\{form\}/);
});

test('branch scope and editor retain real form behavior in the refined layout', () => {
  assert.match(branch, /grid-cols-1 gap-2.5 sm:grid-cols-2/);
  assert.match(branch, /aria-pressed=\{form.branch_id === null\}/);
  assert.match(branch, /branch_id: userBranchId \|\| null/);
  assert.match(editor, /rows=\{6\}/);
  assert.match(editor, /handleInsertFormatting/);
  assert.match(editor, /form.content/);
});
