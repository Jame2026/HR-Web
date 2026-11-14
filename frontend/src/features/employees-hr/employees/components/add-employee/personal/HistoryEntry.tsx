import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Children, cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from 'react';
import { DatePickerDMY } from '@/components/common/DatePickerDMY';
import './historyEntry.css';

export function HistoryEntry({ title, index, onRemove, children }: {
  title: string; index: number; onRemove: () => void; children: ReactNode;
}) {
  const $ui = useAppUiText();
  return (
    <fieldset className="employee-history-entry min-w-0 border border-border bg-white">
      <legend className="sr-only">{title} {index + 1}</legend>
      <div className="flex items-center justify-between gap-2 border-b border-border bg-muted px-3 py-2">
        <span className="text-xs font-semibold text-foreground">{title} {index + 1}</span>
        <button type="button" onClick={onRemove} aria-label={$ui("Remove {{value0}} {{value1}}", { value0: (title.toLowerCase()), value1: (index + 1) })} title={$ui("Remove")}
          className="flex h-7 w-7 shrink-0 items-center justify-center text-muted-foreground hover:bg-rose-50 hover:text-rose-600 cursor-pointer">
          <i className="ri-delete-bin-line text-base" />
        </button>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,220px),1fr))] gap-x-4 gap-y-3 p-3">{children}</div>
    </fieldset>
  );
}

export function HistoryField({ label, wide = false, children }: { label: string; wide?: boolean; children: ReactNode }) {
  const $ui = useAppUiText();
  const id = useId();
  const elements = Children.toArray(children);
  const control = elements.length === 1 && isValidElement(elements[0]) ? elements[0] : null;
  const labelledControl = control && (control.type === 'input' || control.type === 'select' || control.type === 'textarea' || control.type === DatePickerDMY);
  return (
    <div role={labelledControl ? undefined : 'group'} aria-labelledby={labelledControl ? undefined : `${id}-label`} className="min-w-0 space-y-1" style={wide ? { gridColumn: '1 / -1' } : undefined}>
      {labelledControl
        ? <label id={`${id}-label`} htmlFor={id} className="block text-xs font-semibold text-foreground">{$ui(label)}</label>
        : <span id={`${id}-label`} className="block text-xs font-semibold text-foreground">{$ui(label)}</span>}
      {labelledControl ? cloneElement(control as ReactElement<{ id?: string }>, { id }) : children}
    </div>
  );
}
