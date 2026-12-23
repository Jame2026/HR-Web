import { useState } from "react";
import { createPortal } from "react-dom";
import { useUiText } from "@/hooks/useUiText";
import { AlertCard, type AlertVariant } from "./AlertCard";
import { alertStackClasses } from "./alertPosition";

interface FloatingAlertProps {
  variant?: AlertVariant;
  message: string;
}

export function FloatingAlert({ variant = "success", message }: Readonly<FloatingAlertProps>) {
  const $ui = useUiText();
  const [closedMessage, setClosedMessage] = useState<string | null>(null);
  if (closedMessage === message) return null;

  return createPortal(
    <div className={alertStackClasses("top")}>
      <AlertCard
        variant={variant}
        message={$ui(message)}
        onClose={() => setClosedMessage(message)}
        closeLabel={$ui("Close")}
      />
    </div>,
    document.body,
  );
}
