import { memo, useRef } from "react";
import { useUiText } from "@/hooks/useUiText";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/components/ui/dialog";
import type { BinItem } from "../types";

interface RecycleBinConfirmModalProps {
  confirming: BinItem | BinItem[] | null;
  working: boolean;
  onCancel: () => void;
  onConfirm: (item: BinItem | BinItem[]) => void;
}

export const RecycleBinConfirmModal = memo(function RecycleBinConfirmModal({
  confirming,
  working,
  onCancel,
  onConfirm,
}: RecycleBinConfirmModalProps) {
  const $ui = useUiText();
  const cancel = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  if (!confirming) return null;

  const count = Array.isArray(confirming) ? confirming.length : 1;
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !working) onCancel(); }}>
      <DialogContent
        className="z-[1000] w-[calc(100%-2rem)] max-w-sm rounded-xl [&>button]:hidden"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          const active = document.activeElement;
          trigger.current = active instanceof HTMLElement && active !== document.body ? active : null;
          cancel.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          const button = trigger.current;
          if (button?.isConnected && !button.matches(":disabled")) button.focus({ preventScroll: true });
          else document.getElementById("recycle-bin-refresh")?.focus({ preventScroll: true });
        }}
      >
        <DialogTitle>
          {count === 1 ? $ui("Delete 1 record forever?") : $ui("Delete {{count}} records forever?", { count })}
        </DialogTitle>
        <DialogDescription>{$ui("This can’t be undone.")}</DialogDescription>
        <div className="mt-2 flex gap-2 max-[360px]:flex-col">
          <button
            ref={cancel}
            type="button"
            onClick={onCancel}
            disabled={working}
            className="min-h-10 flex-1 rounded-md border border-border bg-background px-4 text-sm font-medium text-foreground hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring cursor-pointer disabled:opacity-50"
          >{$ui("Cancel")}</button>
          <button
            type="button"
            onClick={() => onConfirm(confirming)}
            disabled={working}
            className="min-h-10 flex-1 rounded-md bg-red-600 px-4 text-sm font-medium text-white hover:bg-red-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring cursor-pointer disabled:opacity-50"
          >
            {working ? $ui("Deleting...") : $ui("Delete forever")}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
});
