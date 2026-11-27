import { useUiText } from '@/hooks/useUiText';
import { statusLabel, type AssetWorkflowRequest } from '../assignments/workflowTypes';

export function InventoryRequestStatus({
    request,
    onOpen,
}: {
    request?: AssetWorkflowRequest;
    onOpen?: (id: string) => void;
}) {
    const $ui = useUiText();
    if (!request) return <span className="text-muted-foreground">—</span>;
    return (
        <button
            type="button"
            onClick={() => onOpen?.(request.id)}
            className="whitespace-nowrap rounded-full border border-primary/20 bg-primary/5 px-2.5 py-1 text-left text-xs text-primary hover:bg-primary/10"
        >
            {$ui(request.kind === 'repair' ? 'Repair' : 'Purchase')} · {$ui(statusLabel(request.status))}
        </button>
    );
}
