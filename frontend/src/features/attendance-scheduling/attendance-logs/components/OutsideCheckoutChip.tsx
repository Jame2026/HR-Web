import { useUiText } from '@/hooks/useUiText';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/components/ui/popover';
import { outsideCheckoutDetails } from '../outsideCheckoutDetails';

export function OutsideCheckoutChip({ record }: { record: Parameters<typeof outsideCheckoutDetails>[0] }) {
  const tx = useUiText();
  const info = outsideCheckoutDetails(record);
  if (!info) return null;
  return <Popover><PopoverTrigger asChild><button type="button" onClick={event => event.stopPropagation()} title={tx('Checked out outside')} aria-label={tx('Checked out outside')}
    className="inline-flex min-h-6 cursor-pointer items-center gap-1 rounded text-[11px] font-medium text-emerald-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 dark:text-emerald-400">
    <i aria-hidden="true" className="ri-map-pin-line" />{tx('Outside')}
  </button></PopoverTrigger><PopoverContent onClick={event => event.stopPropagation()} className="w-72 max-w-[calc(100vw-2rem)] space-y-3 text-xs" align="start">
    <p className="font-semibold text-emerald-700 dark:text-emerald-300">{tx('Checked out outside')}</p>
    {info.reason && <p className="whitespace-pre-wrap break-words"><strong>{tx('Reason')}: </strong>{info.reason}</p>}
    {info.location && <p className="break-words"><strong>{tx('Location')}: </strong>{info.location}</p>}
    {info.evidence && <a className="block break-words text-primary underline" href={info.evidence} target="_blank" rel="noopener noreferrer">{info.attachment || tx('View supporting evidence')}</a>}
  </PopoverContent></Popover>;
}
