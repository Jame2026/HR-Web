import { useState } from "react";

export function useAssetRowSelection<T extends { id: string }>(visible: T[]) {
    const [ids, setIds] = useState<Set<string>>(() => new Set());
    const selected = visible.filter((row) => ids.has(row.id));
    const all = visible.length > 0 && selected.length === visible.length;

    return {
        ids: selected.map((row) => row.id),
        exportRows: selected.length ? selected : visible,
        checked: all ? true : selected.length ? "indeterminate" as const : false,
        clear: () => setIds(new Set()),
        selectAll: () => setIds(new Set(visible.map((row) => row.id))),
        toggleAll: () => setIds(new Set(all ? [] : visible.map((row) => row.id))),
        toggle: (id: string) => setIds((current) => {
            const next = new Set(current);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        }),
    };
}
