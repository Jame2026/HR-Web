import { assetStatusConfig } from '../../assetStatuses';
import { useUiText } from '@/hooks/useUiText';
import { useStorageImage } from '@/hooks/useStorageImage';
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
} from '@/shared/components/ui/dropdown-menu';
import type { Branch } from '../../types';
import { formatRecordDate, personName } from '../assignments/assignmentRecords';
import type { AssetMovement } from './assetMovement';

// Same look as the Register Asset list table (AssetsTableView): one line per cell, small pills, ⋮ actions.
const COLUMNS = ['No.', 'Asset Model / Asset Tag ID', 'Category', 'Business Unit (BU)', 'Location', 'Serial Number',
    'Current holder', 'Last Return Date', 'Next recipient', 'Condition', 'Status'];

function MovementRow({ movement, number, branches, onView, selection }: {
    movement: AssetMovement; number: number; branches: Branch[]; onView: (id: string) => void;
    selection?: { ids: string[]; toggle: (id: string) => void; disabled: boolean };
}) {
    const $ui = useUiText();
    const { asset, cycles, pending, unmatchedReturns } = movement;
    const photo = useStorageImage(asset.photo_url);
    const model = asset.branch_model?.trim() || asset.name;
    const current = cycles.find((cycle) => cycle.current)?.assignment;
    const returnedDate = [...cycles.flatMap((cycle) => cycle.returned ? [cycle.returned.date] : []),
        ...unmatchedReturns.map((record) => record.date)].sort().at(-1);
    const statusCfg = assetStatusConfig({ ...asset, status: asset.employee_id ? 'active' : asset.status });
    const isSelected = !!selection?.ids.includes(asset.id);
    const holder = current?.employeeName || personName(asset.employees);
    return <tr className={`border-b border-border transition-colors ${isSelected ? 'bg-sky-50/50 hover:bg-sky-50/80' : 'hover:bg-accent'}`}>
        {selection && <td className="w-10 px-4 py-3 text-center">
            <input type="checkbox" checked={isSelected}
                disabled={!!asset.employee_id || selection.disabled}
                aria-label={$ui('Select {{value0}}', { value0: asset.asset_tag || model })}
                title={asset.employee_id ? $ui('Return assigned assets before deleting them.') : undefined}
                onChange={() => selection.toggle(asset.id)}
                className="h-3.5 w-3.5 cursor-pointer rounded-sm border-input text-primary focus:ring-primary disabled:cursor-not-allowed disabled:opacity-40" />
        </td>}
        <td className="px-3 py-3 text-xs font-medium text-foreground">{number}</td>
        <td className="max-w-[220px] px-4 py-3 text-foreground">
            <div className="flex min-w-0 items-center gap-2">
                {photo && <img src={photo} alt={model} className="h-6 w-6 shrink-0 rounded-xs border border-border object-cover" />}
                <div className="min-w-0">
                    <button type="button" onClick={() => onView(asset.id)} title={model}
                        className="block max-w-full truncate text-left font-medium hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        {model}
                    </button>
                    <p className="truncate text-[11px] text-muted-foreground">{asset.asset_tag || '—'}</p>
                </div>
            </div>
        </td>
        <td className="whitespace-nowrap px-4 py-3" title={asset.type || undefined}>{asset.category || asset.type || '—'}</td>
        <td className="px-4 py-3">{asset.branches?.name || branches.find((branch) => branch.id === asset.branch_id)?.name || '—'}</td>
        <td className="px-4 py-3">{asset.site || '—'}</td>
        <td className="whitespace-nowrap px-4 py-3">{asset.serial_number || '—'}</td>
        <td className="whitespace-nowrap px-4 py-3"
            title={asset.employee_id && current?.date ? `${$ui('Assigned')}: ${formatRecordDate(current.date)}` : undefined}>
            {holder || (asset.employee_id ? $ui('Unknown') : '—')}
        </td>
        <td className="whitespace-nowrap px-4 py-3">{formatRecordDate(returnedDate || '')}</td>
        <td className="whitespace-nowrap px-4 py-3">{pending ? <span className="inline-flex items-center gap-1.5"
            title={formatRecordDate(pending.metadata?.effective_date || '')}>
            {pending.metadata?.employee_name || '—'}
            <span className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-700">{$ui('Pending')}</span>
        </span> : '—'}</td>
        <td className="whitespace-nowrap px-4 py-3 text-xs">
            <span className="inline-flex items-center rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground">
                {asset.condition || '—'}
            </span>
        </td>
        <td className="whitespace-nowrap px-4 py-3 text-xs">
            <span style={statusCfg.style} className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusCfg.bg} ${statusCfg.text} ${statusCfg.border}`}>
                <span style={statusCfg.dotStyle} className={`h-1.5 w-1.5 rounded-full ${statusCfg.dot}`} />
                {$ui(statusCfg.label)}
            </span>
        </td>
        <td className="w-14 px-3 py-3 text-right">
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <button type="button" aria-label={`${$ui('Actions')}: ${model}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-accent">
                        <i className="ri-more-2-fill text-lg" aria-hidden="true" />
                    </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent data-asset-popup="" align="end" className="min-w-[8rem]">
                    <DropdownMenuItem onSelect={() => onView(asset.id)}>
                        <i className="ri-eye-line" aria-hidden="true" />
                        {$ui('View Details')}
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </td>
    </tr>;
}

export function AssetMovementTable({ movements, offset, branches, onView, selection }: {
    movements: AssetMovement[]; offset: number; branches: Branch[]; onView: (id: string) => void;
    selection?: { ids: string[]; toggle: (id: string) => void; checked: boolean | 'indeterminate'; toggleAll: () => void; disabled: boolean };
}) {
    const $ui = useUiText();
    return <div className="asset-directory-scroll">
        <table className="asset-directory-table w-full border-collapse text-left text-xs" aria-label={$ui('Asset Movement')}>
            <thead>
                <tr className="select-none border-b border-border bg-white text-[11px] font-medium text-foreground">
                    {selection && <th scope="col" className="w-10 px-4 py-3 text-center">
                        <input type="checkbox" aria-label={$ui('Select all assets')}
                            checked={selection.checked === true}
                            ref={(element) => { if (element) element.indeterminate = selection.checked === 'indeterminate'; }}
                            disabled={selection.disabled} onChange={selection.toggleAll}
                            className="h-3.5 w-3.5 cursor-pointer rounded-sm border-input text-primary focus:ring-primary disabled:opacity-40" />
                    </th>}
                    {COLUMNS.map((label) => <th key={label} scope="col"
                        className={`whitespace-nowrap py-3 font-medium ${label === 'No.' ? 'w-12 px-3' : 'px-4'}`}>{$ui(label)}</th>)}
                    <th scope="col" className="w-14 px-3 py-3 text-right">{$ui('Actions')}</th>
                </tr>
            </thead>
            <tbody>{movements.map((movement, index) => <MovementRow key={movement.asset.id}
                movement={movement} number={offset + index + 1} branches={branches} onView={onView} selection={selection} />)}</tbody>
        </table>
    </div>;
}
