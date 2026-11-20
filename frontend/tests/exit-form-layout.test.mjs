import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const base = '../src/features/recruitment-onboarding/offboarding/exits/components/';
const [modal, employee, info, contract, severance, attachment] = await Promise.all([
  read(`${base}ExitFormModal.tsx`),
  read(`${base}modal/ExitEmployeeSection.tsx`),
  read(`${base}modal/ExitInfoSection.tsx`),
  read(`${base}modal/ExitContractSection.tsx`),
  read(`${base}modal/ExitSeveranceSection.tsx`),
  read(`${base}modal/ExitAttachmentSection.tsx`),
]);

test('Exit form uses the shared full-page Change Status shell', () => {
  assert.match(modal, /createPortal\(modalContent, document\.body\)/);
  assert.match(modal, /useSidebar/);
  assert.match(modal, /ScrollToTopButton/);
  assert.match(modal, /fixed top-\[calc\(5rem\+env\(safe-area-inset-top,0px\)\)\] bottom-0 right-0 z-30/);
  assert.match(modal, /change-status-form[\s\S]*font-display/);
  // Full-page forms appear in place; the old slide-in cover animation showed torn frames,
  // and the left transition stays off until after the first paint.
  assert.doesNotMatch(modal, /animate-fullscreen-cover/);
  assert.match(modal, /const transitionsOn = useDeferredTransitions\(\)/);
  assert.match(modal, /\$\{transitionsOn \? "transition-\[left\] duration-300 ease-in-out" : ""\}/);
  // Content fills the panel and a backdrop covers the page behind it.
  assert.match(modal, /className="w-full space-y-4"/);
  assert.match(modal, /left-0 right-0 bottom-0 z-20 bg-white/);
  assert.match(modal, /<Button[\s\S]*size="lg"/);
  assert.match(modal, /min-w-\[12\.5rem\]/);
  assert.doesNotMatch(modal, /max-w-3xl/);
});

test('Exit sections render as Change Status-style cards with sky headings', () => {
  const sections = [employee, info, contract, severance, attachment];
  for (const source of sections) {
    assert.match(source, /rounded-2xl border border-slate-200\/80/);
    assert.match(source, /text-sm font-bold text-\[#0284c7\] uppercase tracking-wider/);
  }
  for (const source of [employee, info, contract, attachment]) {
    assert.match(source, /import \{ FieldRow \}/);
    assert.match(source, /<FieldRow/);
  }
});

test('Exit controls follow the global 36px / 6px / 14px form baseline', () => {
  assert.match(info, /h-\[36px\] px-3\.5 rounded-\[6px\]/);
  assert.match(contract, /h-\[36px\] px-3\.5 rounded-\[6px\]/);
  // The employee picker keeps the 36px baseline on the field wrapper, like the Leave picker.
  assert.match(employee, /flex h-\[36px\] w-full items-center rounded-\[6px\] border/);
  assert.match(employee, /h-full min-w-0 flex-1 bg-transparent px-3\.5 text-sm/);
  assert.match(severance, /h-\[36px\] px-3\.5 rounded-\[6px\]/);
  assert.doesNotMatch(info, /py-2\.5 rounded-lg bg-white border border-input text-xs/);
  assert.doesNotMatch(contract, /py-2\.5 rounded-lg bg-white border border-input text-xs/);
});

test('Dialog focus effect does not steal focus while typing in the employee search', () => {
  // The form state lives in the page, so every keystroke hands the modal a new onClose.
  // The effect must depend on isOpen only and read saving/onClose through refs.
  assert.match(modal, /const savingRef = useRef\(saving\);/);
  assert.match(modal, /const onCloseRef = useRef\(onClose\);/);
  assert.match(modal, /savingRef\.current = saving;/);
  assert.match(modal, /onCloseRef\.current = onClose;/);
  assert.match(modal, /if \(event\.key === "Escape" && !savingRef\.current\) onCloseRef\.current\(\);/);
  assert.match(modal, /requestAnimationFrame\(\(\) => dialogRef\.current\?\.focus\(\)\);/);
  assert.match(modal, /\}, \[isOpen\]\);/);
  assert.doesNotMatch(modal, /\}, \[isOpen, saving, onClose\]\);/);
});

test('Selecting an employee shows the shared Change Status summary card', () => {
  assert.match(modal, /import \{ ChangeStatusEmployeeSummary \} from "@\/features\/employees-hr\/employees\/components\/change-status\/ChangeStatusEmployeeSummary"/);
  assert.match(modal, /const summaryEmployee = selectedEmp \?\? editing\?\.employees \?\? null/);
  assert.match(modal, /\{summaryEmployee && <ChangeStatusEmployeeSummary employee=\{summaryEmployee\} \/>\}/);
  // The old inline "Selected: ..." chip is replaced by the summary card.
  assert.doesNotMatch(employee, /Selected:\"\)\}<strong>/);
  assert.match(employee, /const clearSelection = \(\) => \{/);
});

test('Exit form keeps its existing submit, upload, and option data flow', () => {
  assert.match(modal, /onSubmit=\{onSubmit\}/);
  assert.match(modal, /<ExitAttachmentSection[\s\S]*onUploadDocument=\{onUploadDocument\}/);
  assert.match(modal, /calculateExitNoticePeriod/);
  assert.match(modal, /disabled=\{saving \|\| !form\.employee_id\}/);
});
