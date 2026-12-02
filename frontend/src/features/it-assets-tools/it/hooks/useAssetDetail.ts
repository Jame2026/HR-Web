import { useSearchParams } from "react-router-dom";

export function useAssetDetail(kind: string) {
    const [params, setParams] = useSearchParams();
    const prefix = `${kind}:`;
    const detail = params.get("detail");
    const id = detail?.startsWith(prefix) ? detail.slice(prefix.length) : null;

    const open = (recordId: string) => setParams((current) => {
        const next = new URLSearchParams(current);
        next.set("detail", prefix + recordId);
        return next;
    });

    const close = () => setParams((current) => {
        const next = new URLSearchParams(current);
        if (next.get("detail")?.startsWith(prefix)) next.delete("detail");
        return next;
    }, { replace: true });

    return { id, open, close };
}
