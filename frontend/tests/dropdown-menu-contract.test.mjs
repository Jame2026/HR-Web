import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const source = await readFile(new URL('../src/shared/components/ui/dropdown-menu.tsx', import.meta.url), 'utf8');

const contentStart = source.indexOf('const DropdownMenuContent');
const contentEnd = source.indexOf('DropdownMenuContent.displayName');
const contentBlock = contentStart >= 0 && contentEnd > contentStart
  ? source.slice(contentStart, contentEnd)
  : '';

const rootRender = source.match(/<DropdownMenuPrimitive\.Root[\s\S]*?\/>/)?.[0] ?? '';

test('shared dropdown root is a non-modal wrapper that forwards every root prop', () => {
  assert.doesNotMatch(source, /const DropdownMenu = DropdownMenuPrimitive\.Root;/);
  assert.match(source, /modal\s*=\s*false/);
  assert.match(source, /defaultOpen/);
  assert.match(source, /open:\s*openProp/);
  assert.ok(rootRender, 'Root render exists');
  assert.match(rootRender, /modal=\{modal\}/);
  assert.match(rootRender, /open=\{open\}/);
  assert.match(rootRender, /onOpenChange=\{handleOpenChange\}/);
  assert.match(rootRender, /\{\.\.\.props\}/);
});

test('shared dropdown exposes a memoized close function through a private context', () => {
  assert.match(source, /DropdownMenuContext\.Provider/);
  assert.match(source, /React\.useCallback\(\(\) => handleOpenChange\(false\)/);
  assert.match(source, /React\.useMemo\(\(\) => \(\{ close \}\), \[close\]\)/);
  assert.match(contentBlock, /React\.useContext\(DropdownMenuContext\)/);
  assert.match(contentBlock, /menuContext\.close\(\)/);
});

test('shared dropdown content stays portaled, motionless and collision padded', () => {
  assert.ok(contentBlock, 'Content component exists');
  assert.match(contentBlock, /<DropdownMenuPrimitive\.Portal>/);
  assert.match(contentBlock, /data-motion="none"/);
  assert.match(contentBlock, /sideOffset\s*=\s*4/);
  assert.match(contentBlock, /collisionPadding\s*=\s*8/);
  assert.match(contentBlock, /collisionPadding=\{collisionPadding\}/);
});

test('shared dropdown content consumes Tab before Radix so focus can leave', () => {
  assert.ok(contentBlock, 'Content component exists');
  assert.match(contentBlock, /event\.key !== "Tab"/);
  assert.match(contentBlock, /event\.preventDefault\(\)/);
  assert.match(contentBlock, /aria-labelledby/);
  assert.match(contentBlock, /requestAnimationFrame/);
  assert.match(contentBlock, /event\.shiftKey/);
  // The adjacent-tabbable helper must skip hidden nodes and the menu subtree.
  assert.match(source, /a\[href\],button:not\(\[disabled\]\),input:not\(\[disabled\]\),select:not\(\[disabled\]\),textarea:not\(\[disabled\]\),\[tabindex\]:not\(\[tabindex="-1"\]\)/);
  assert.match(source, /content\.contains\(element\)/);
  assert.match(source, /getClientRects\(\)\.length > 0/);
});

test('shared dropdown avoids body locks, document mousedown listeners and entrance motion', () => {
  assert.doesNotMatch(source, /document\.body\.style\.pointerEvents/);
  assert.doesNotMatch(source, /style\.pointerEvents\s*=/);
  assert.doesNotMatch(source, /setProperty\(\s*['"]pointer-events['"]/);
  assert.doesNotMatch(source, /document\.addEventListener\(\s*['"]mousedown['"]/);
  assert.doesNotMatch(source, /animate-(?:in|out)|fade-(?:in|out)|zoom-(?:in|out)/);
});

test('shared dropdown keeps its existing named exports', () => {
  for (const name of [
    'DropdownMenu',
    'DropdownMenuTrigger',
    'DropdownMenuContent',
    'DropdownMenuItem',
    'DropdownMenuLabel',
    'DropdownMenuSeparator',
    'DropdownMenuGroup',
    'DropdownMenuPortal',
    'DropdownMenuRadioGroup',
    'DropdownMenuRadioItem',
  ]) {
    assert.match(source, new RegExp(`\\b${name}\\b`), `${name} export retained`);
  }
});
