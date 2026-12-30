import { useEffect, useRef, useState } from 'react';
import { useUiText } from '@/hooks/useUiText';
import { settleConfirmation, subscribeConfirmation, type ConfirmationOptions } from './confirmation';

type Pending = { options: ConfirmationOptions; resolve: (confirmed: boolean) => void };

const toneClasses = {
  danger: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
  warning: 'bg-warning text-warning-foreground hover:bg-warning/90',
  information: 'bg-info text-info-foreground hover:bg-info/90',
  standard: 'bg-primary text-primary-foreground hover:bg-primary/90',
};
const icons = { danger: 'ri-error-warning-line', warning: 'ri-alert-line', information: 'ri-information-line', standard: 'ri-question-line' };

function inferTone(message: string): keyof typeof toneClasses {
  if (/delete|remove|void|revoke|discard|clear|recycle bin/i.test(message)) return 'danger';
  if (/reset|cancel|withdraw|reject|deactivate|rebuild/i.test(message)) return 'warning';
  if (/approve|activate|restore|complete/i.test(message)) return 'information';
  return 'standard';
}

function isDeleteRequest(options?: ConfirmationOptions) {
  return /delet|remove|recycle bin|លុប/i.test(`${options?.title ?? ''} ${options?.message ?? ''} ${options?.confirmLabel ?? ''}`);
}

export function ConfirmationHost() {
  const $ui = useUiText();
  const dialog = useRef<HTMLDialogElement>(null);
  const busy = useRef(false);
  const [request, setRequest] = useState<Pending | null>(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [reason, setReason] = useState('');

  useEffect(() => subscribeConfirmation((next) => { setReason(''); setRequest(next); }), []);
  useEffect(() => {
    const element = dialog.current;
    if (request && element && !element.open) element.showModal();
    if (!request && element?.open) element.close();
  }, [request]);

  const options = request?.options;
  const tone = options?.tone ?? inferTone(options?.message ?? '');
  const style = options?.style ?? 'minimal';
  const placement = options?.placement ?? (style !== 'popover' && isDeleteRequest(options) ? 'right' : 'center');
  const title = options?.title ?? (tone === 'danger' ? $ui('Confirm action') : $ui('Please confirm'));
  const actionLabel = options?.confirmLabel ?? (/\b(remove|restore|approve|reject|cancel|withdraw|activate|deactivate|reset|revoke|archive|discard|rebuild|clear|void)\b/i.exec(options?.message ?? '')?.[1] ?? (/\bdelete\b/i.test(options?.message ?? '') ? 'Delete' : 'Confirm'));
  const reasonMissing = Boolean(options?.reasonLabel) && !reason.trim();
  const finish = (confirmed: boolean) => {
    if (busy.current) return;
    dialog.current?.close();
    settleConfirmation(confirmed);
  };
  const accept = async () => {
    if (!options || busy.current || reasonMissing) return;
    if (!options.onConfirm) { finish(true); return; }
    busy.current = true;
    setProcessing(true);
    setError('');
    try {
      await options.onConfirm(reason.trim());
      busy.current = false;
      settleConfirmation(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : $ui('Action failed. Please try again.'));
    } finally {
      busy.current = false;
      setProcessing(false);
    }
  };
  const rect = style === 'popover' ? options?.anchor?.getBoundingClientRect() : null;
  const position = rect ? {
    left: Math.max(12, Math.min(rect.left, window.innerWidth - 332)),
    top: rect.bottom + 12 + 220 > window.innerHeight ? Math.max(12, rect.top - 220) : rect.bottom + 12,
    margin: 0,
  } : undefined;

  return <dialog ref={dialog} aria-labelledby="global-confirm-title" aria-describedby="global-confirm-message"
    onCancel={(event) => { event.preventDefault(); finish(false); }}
    // An open form dialog cancels the native Escape handling, so it is handled here too.
    onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); finish(false); } }}
    style={position}
    className={`confirmation-dialog pointer-events-auto ${placement === 'right' ? 'confirmation-dialog--right' : ''} fixed z-[1000] max-h-[calc(100dvh-24px)] w-[calc(100vw-24px)] overflow-y-auto rounded-xl border border-border bg-card p-0 text-card-foreground shadow-2xl ${style === 'popover' ? 'max-w-xs' : style === 'detailed' ? 'max-w-lg' : 'max-w-sm'}`}>
    <div className={style === 'popover' ? 'p-4' : 'p-6'}>
      <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
        <i className={`${icons[tone]} text-lg ${tone === 'danger' ? 'text-destructive' : tone === 'warning' ? 'text-warning' : 'text-primary'}`} aria-hidden="true" />
        {$ui('Confirm action')}
      </div>
      <h2 id="global-confirm-title" className="text-base font-semibold">{title}</h2>
      <p id="global-confirm-message" className="mt-3 break-words text-sm leading-6 text-muted-foreground">{options?.message}</p>
      {style === 'detailed' && options?.details && <div className="mt-4 break-words rounded-md border border-border bg-muted p-3 text-sm">{options.details}</div>}
      {options?.reasonLabel && <label className="mt-4 block space-y-1.5 text-xs">
        <span className="font-semibold text-foreground">{options.reasonLabel}<span className="text-destructive"> *</span></span>
        <textarea rows={3} maxLength={2000} required disabled={processing} value={reason} onChange={(event) => setReason(event.target.value)}
          className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
      </label>}
      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
      <div className="mt-6 flex gap-2 max-[360px]:flex-col">
        <button type="button" disabled={processing} onClick={() => finish(false)} className="min-h-10 flex-1 rounded-md border border-border bg-background px-4 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50">{$ui(options?.cancelLabel ?? 'Cancel')}</button>
        <button type="button" disabled={processing || reasonMissing} onClick={() => void accept()} className={`min-h-10 flex-1 rounded-md px-4 text-sm font-medium capitalize focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50 ${toneClasses[tone]}`}>{processing ? $ui('Processing...') : $ui(actionLabel)}</button>
      </div>
    </div>
  </dialog>;
}
