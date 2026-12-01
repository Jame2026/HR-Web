import { useUiText } from '@/hooks/useUiText';
import { useStorageImage } from '@/hooks/useStorageImage';
import { ASSET_STATUS_CONFIG } from '../../constants';
import type { Branch } from '../../types';
import { formatRecordDate, personName } from '../assignments/assignmentRecords';
import type { AssetMovement } from './assetMovement';

function MovementRow({ movement, number, branches, onView }: {
    movement: AssetMovement; number: number; branches: Branch[]; onView: (id: string) => void;
}) {
    const $ui = useUiText();
    const { asset, cycles, pending, unmatchedReturns } = movement;
    const photo = useStorageImage(asset.photo_url);
    const current = cycles.find((cycle) => cycle.current)?.assignment;
    const returnedDate = [...cycles.flatMap((cycle) => cycle.returned ? [cycle.returned.date] : []),
        ...unmatchedReturns.map((record) => record.date)].sort().at(-1);
    const status = asset.employee_id ? 'Assigned' : ASSET_STATUS_CONFIG[asset.status]?.label || asset.status;
    const statusStyle = ASSET_STATUS_CONFIG[asset.employee_id ? 'active' : asset.status];
    return <tr className="border-b border-border last:border-b-0 hover:bg-accent/30">
        <td className="px-4 py-4 text-muted-foreground">{number}</td>
        <td className="min-w-64 px-4 py-4">
            <div className="flex items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted">
                    {photo ? <img src={photo} alt="" className="size-full object-cover" /> : <i className="ri-computer-line text-xl text-muted-foreground" aria-hidden="true" />}
                </div>
                <div className="min-w-0">
                    <button type="button" onClick={() => onView(asset.id)} className="text-left font-medium hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        {asset.branch_model || asset.name}
                    </button>
                    <p className="mt-1 break-all text-xs text-muted-foreground">{asset.asset_tag || '—'}</p>
                    <p className="mt-1 break-all text-xs text-muted-foreground">{$ui('Serial Number')}: {asset.serial_number || '—'}</p>
                </div>
            </div>
        </td>
        <td className="min-w-32 px-4 py-4"><p>{asset.category || '—'}</p><p className="mt-1 text-xs text-muted-foreground">{asset.type || '—'}</p></td>
        <td className="min-w-48 px-4 py-4"><p>{asset.branches?.name || branches.find((branch) => branch.id === asset.branch_id)?.name || '—'}</p>
            <p className="mt-1 text-xs text-muted-foreground">{asset.site || '—'}</p></td>
        <td className="min-w-44 px-4 py-4"><p>{current?.employeeName || personName(asset.employees) || $ui(asset.employee_id ? 'Unknown' : 'Unassigned')}</p>
            {asset.employee_id && <p className="mt-1 text-xs text-muted-foreground">{$ui('Assigned')}: {formatRecordDate(current?.date || '')}</p>}</td>
        <td className="whitespace-nowrap px-4 py-4">{formatRecordDate(returnedDate || '')}</td>
        <td className="min-w-44 px-4 py-4">{pending ? <>
            <p>{pending.metadata?.employee_name || '—'}</p>
            <p className="mt-1 text-xs text-muted-foreground">{formatRecordDate(pending.metadata?.effective_date || '')}</p>
            <span className="mt-1 inline-flex rounded bg-sky-50 px-2 py-0.5 text-xs text-sky-700">{$ui('Pending')}</span>
        </> : <span className="text-muted-foreground">—</span>}</td>
        <td className="px-4 py-4">{asset.condition || '—'}</td>
        <td className="px-4 py-4"><span className={`inline-flex whitespace-nowrap rounded px-2 py-1 text-xs font-medium ${statusStyle ? `${statusStyle.bg} ${statusStyle.text}` : 'bg-muted text-muted-foreground'}`}>{$ui(status)}</span></td>
        <td className="px-4 py-4 text-right"><button type="button" onClick={() => onView(asset.id)}
            aria-label={$ui('View details for {{value0}}', { value0: asset.asset_tag || asset.name })}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded border border-input px-3 py-2 text-xs font-medium hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <i className="ri-eye-line" aria-hidden="true" />{$ui('View Details')}
        </button></td>
    </tr>;
}

export function AssetMovementTable({ movements, offset, branches, onView }: {
    movements: AssetMovement[]; offset: number; branches: Branch[]; onView: (id: string) => void;
}) {
    const $ui = useUiText();
    return <div className="min-w-0 overflow-hidden rounded-lg border border-border bg-card">
        <div className="max-w-full overflow-x-auto">
            <table className="w-full text-left text-sm" aria-label={$ui('Asset Movement')}>
                <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><tr>
                    {['No.', 'Asset Model / Asset Tag ID', 'Category / Type', 'Business Unit / Location', 'Current holder', 'Last Return Date', 'Next recipient', 'Condition', 'Status', 'Actions'].map((label) =>
                        <th key={label} scope="col" className={`whitespace-nowrap px-4 py-3 font-medium ${label === 'Actions' ? 'text-right' : ''}`}>{$ui(label)}</th>)}
                </tr></thead>
                <tbody>{movements.map((movement, index) => <MovementRow key={movement.asset.id}
                    movement={movement} number={offset + index + 1} branches={branches} onView={onView} />)}</tbody>
            </table>
        </div>
    </div>;
}
