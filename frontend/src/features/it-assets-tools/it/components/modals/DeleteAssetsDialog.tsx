import { useEffect, useRef, useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import type { ITAsset } from "../../types";

interface Props {
    assets: ITAsset[];
    onDelete: (asset: ITAsset, quiet?: boolean) => Promise<boolean>;
    onDeleted: (ids: string[]) => void;
    /** When given, deletes run quietly and this reports the batch once (one toast, one reload). */
    onFinish?: (removed: number, failed: number) => Promise<void>;
    onClose: () => void;
}

export function DeleteAssetsDialog({ assets, onDelete, onDeleted, onFinish, onClose }: Props) {
    const $ui = useUiText();
    const [remaining, setRemaining] = useState(assets);
    const [deleting, setDeleting] = useState(false);
    const [failed, setFailed] = useState(false);
    const pending = useRef(false);
    const mounted = useRef(true);
    const cancelButton = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
        };
    }, []);

    const confirmDelete = async () => {
        if (pending.current || !remaining.length) return;
        pending.current = true;
        setDeleting(true);
        setFailed(false);
        const removed: string[] = [];
        const failures: ITAsset[] = [];
        try {
            for (const asset of remaining) {
                if (!mounted.current) return;
                try {
                    if (await onDelete(asset, !!onFinish)) removed.push(asset.id);
                    else failures.push(asset);
                } catch {
                    failures.push(asset);
                }
            }
            if (onFinish) await onFinish(removed.length, failures.length);
            if (!mounted.current) return;
            onDeleted(removed);
            if (!failures.length) onClose();
            else {
                setRemaining(failures);
                setFailed(true);
            }
        } finally {
            pending.current = false;
            if (mounted.current) setDeleting(false);
        }
    };

    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open && !pending.current) onClose();
            }}
        >
            <DialogContent data-asset-popup=""
                role="alertdialog"
                className={`w-[calc(100vw-32px)] max-w-md gap-0 overflow-hidden rounded-lg p-0 sm:left-auto sm:right-[clamp(16px,3vw,48px)] sm:translate-x-0 ${deleting ? "[&>button]:pointer-events-none [&>button]:opacity-40" : ""}`}
                aria-busy={deleting}
                onOpenAutoFocus={(event) => {
                    event.preventDefault();
                    cancelButton.current?.focus({ preventScroll: true });
                }}
                onEscapeKeyDown={(event) => {
                    if (pending.current) event.preventDefault();
                }}
                onInteractOutside={(event) => {
                    if (pending.current) event.preventDefault();
                }}
            >
                <div className="p-6">
                    <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                        <i className="ri-delete-bin-line text-xl" aria-hidden="true" />
                    </div>
                    <DialogTitle className="text-lg font-semibold">
                        {$ui(remaining.length === 1 ? "Delete asset?" : "Delete assets?")}
                    </DialogTitle>
                    <DialogDescription className="mt-2 text-sm leading-relaxed">
                        {$ui(
                            remaining.length === 1
                                ? "This asset will be moved to the Recycle Bin."
                                : "These {{count}} assets will be moved to the Recycle Bin.",
                            { count: remaining.length },
                        )}
                    </DialogDescription>
                    <ul
                        aria-label={$ui("Assets to delete")}
                        className="mt-4 max-h-40 space-y-2 overflow-y-auto rounded-lg border border-border bg-muted/40 p-3"
                    >
                        {remaining.map((asset) => (
                            <li key={asset.id} className="min-w-0">
                                <p className="break-words text-sm font-medium">{asset.name}</p>
                                <p className="break-words text-xs text-muted-foreground">{asset.asset_tag || "—"}</p>
                            </li>
                        ))}
                    </ul>
                    {failed && (
                        <p role="alert" className="mt-3 text-sm text-destructive">
                            {$ui("Some assets could not be deleted. Please try again.")}
                        </p>
                    )}
                </div>
                <div className="flex justify-end gap-2 border-t border-border bg-muted/20 px-6 py-4">
                    <Button ref={cancelButton} type="button" variant="outline" disabled={deleting} onClick={onClose}>
                        {$ui("Cancel")}
                    </Button>
                    <Button
                        type="button"
                        variant="destructive"
                        disabled={deleting}
                        onClick={() => void confirmDelete()}
                    >
                        {deleting && <i className="ri-loader-4-line animate-spin" aria-hidden="true" />}
                        {$ui("Delete")}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
