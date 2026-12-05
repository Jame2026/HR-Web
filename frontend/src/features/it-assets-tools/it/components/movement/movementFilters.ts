import type { AssetMovement } from './assetMovement';

/** Match an asset when any recorded movement falls within the inclusive date range. */
export function movementInDateRange(movement: AssetMovement, from: string, to: string) {
    if (!from && !to) return true;
    const dates = [
        movement.registration?.created_at || movement.asset.created_at,
        ...movement.cycles.flatMap(cycle => [cycle.assignment.date, cycle.returned?.date]),
        ...movement.unmatchedReturns.map(record => record.date),
        ...movement.statusChanges.map(event => event.metadata?.effective_date || event.created_at),
        ...movement.activity.map(event => event.metadata?.effective_date || event.created_at),
        movement.pending?.metadata?.effective_date || movement.pending?.created_at,
    ];
    return dates.some(value => {
        const date = value?.slice(0, 10);
        return !!date && (!from || date >= from) && (!to || date <= to);
    });
}
