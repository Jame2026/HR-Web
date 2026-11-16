import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const source = await readFile(new URL('../src/components/SearchableSelect.tsx', import.meta.url), 'utf8');

test('search results use directly clickable buttons instead of a reset controlled select', () => {
  assert.doesNotMatch(source, /<select[\s>]/);
  assert.doesNotMatch(source, /value=""[\s\S]*onChange=\{\(event\)/);
  assert.match(source, /role="listbox"/);
  assert.match(source, /role="option"/);
  assert.match(source, /type="button"[\s\S]*onClick=\{\(\) => handleSelect\(option\.value\)\}/);
});

test('search results retain keyboard selection and escape focus handling', () => {
  assert.match(source, /focusOption\(e\.key === "ArrowDown" \? 1 : -1\)/);
  assert.match(source, /triggerRef\.current\?\.focus\(\)/);
  assert.match(source, /onKeyDown=\{handleKeyDown\}/);
});
