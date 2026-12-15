import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

interface TopLayerDialogProps {
  open: boolean;
  onClose: () => void;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  className?: string;
  closeOnBackdrop?: boolean;
  children: ReactNode;
}

function isOutsideDialogBounds(dialog: HTMLDialogElement, event: PointerEvent): boolean {
  const rect = dialog.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}

export function TopLayerDialog({
  open,
  onClose,
  ariaLabel,
  ariaLabelledBy,
  className = "",
  closeOnBackdrop = true,
  children,
}: Readonly<TopLayerDialogProps>) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const onCloseRef = useRef(onClose);
  const cleanupClosingRef = useRef(false);

  onCloseRef.current = onClose;

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;

    cleanupClosingRef.current = false;
    if (!dialog.open) {
      dialog.showModal();
    }

    return () => {
      cleanupClosingRef.current = true;
      if (dialog.open) {
        dialog.close();
      }
    };
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;

    const handleNativeClose = () => {
      if (!cleanupClosingRef.current) {
        onCloseRef.current();
      }
    };

    dialog.addEventListener("close", handleNativeClose);
    if (!closeOnBackdrop || "closedBy" in HTMLDialogElement.prototype) {
      return () => dialog.removeEventListener("close", handleNativeClose);
    }

    let pointerDownOutside = false;
    const handlePointerDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && event.button !== 0) {
        pointerDownOutside = false;
        return;
      }
      pointerDownOutside = isOutsideDialogBounds(dialog, event);
    };
    const handlePointerUp = (event: PointerEvent) => {
      const pointerUpOutside = isOutsideDialogBounds(dialog, event);
      if (pointerDownOutside && pointerUpOutside && dialog.open) {
        dialog.close();
      }
      pointerDownOutside = false;
    };

    dialog.addEventListener("pointerdown", handlePointerDown);
    dialog.addEventListener("pointerup", handlePointerUp);
    return () => {
      dialog.removeEventListener("close", handleNativeClose);
      dialog.removeEventListener("pointerdown", handlePointerDown);
      dialog.removeEventListener("pointerup", handlePointerUp);
    };
  }, [open, closeOnBackdrop]);

  if (!open || typeof document === "undefined") {
    return null;
  }

  const closedByValue = closeOnBackdrop ? "any" : "closerequest";

  return createPortal(
    <dialog
      ref={dialogRef}
      data-motion="none"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      className={`attachment-preview-dialog m-auto border-0 bg-transparent p-0 text-inherit outline-none ${className}`}
      {...({ closedby: closedByValue } as Record<string, string>)}
    >
      {children}
    </dialog>,
    document.body,
  );
}
