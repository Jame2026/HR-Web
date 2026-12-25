export type ConfirmationTone = 'danger' | 'warning' | 'information' | 'standard';
export type ConfirmationStyle = 'minimal' | 'detailed' | 'popover';
export type ConfirmationPlacement = 'center' | 'right';

export interface ConfirmationOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ConfirmationTone;
  style?: ConfirmationStyle;
  placement?: ConfirmationPlacement;
  details?: string;
  anchor?: HTMLElement | null;
  reasonLabel?: string;
  onConfirm?: (reason: string) => void | Promise<void>;
}

type Request = { options: ConfirmationOptions; resolve: (confirmed: boolean) => void };
const queue: Request[] = [];
let listener: ((request: Request | null) => void) | null = null;
let active: Request | null = null;

function showNext() {
  if (active || !listener) return;
  active = queue.shift() ?? null;
  listener(active);
}

export function confirmAction(options: string | ConfirmationOptions): Promise<boolean> {
  return new Promise((resolve) => {
    const normalized = typeof options === 'string' ? { message: options } : options;
    queue.push({ options: { ...normalized, anchor: normalized.anchor ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null) }, resolve });
    showNext();
  });
}

export async function confirmActionWithReason(options: Omit<ConfirmationOptions, 'onConfirm'> & { reasonLabel: string }): Promise<string | null> {
  let reason = '';
  const confirmed = await confirmAction({ ...options, onConfirm: (value) => { reason = value; } });
  return confirmed ? reason : null;
}

export function subscribeConfirmation(next: (request: Request | null) => void) {
  listener = next;
  showNext();
  return () => { if (listener === next) listener = null; };
}

export function settleConfirmation(confirmed: boolean) {
  const current = active;
  active = null;
  current?.resolve(confirmed);
  listener?.(null);
  queueMicrotask(showNext);
}
