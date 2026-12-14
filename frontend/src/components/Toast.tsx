/* eslint-disable react-refresh/only-export-components */
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useEffect } from "react";
import { stripEmojis } from "@/shared/lib/stripEmojis";
import { AlertCard, alertStackClasses } from "./alerts";

interface Toast {
  id: string;
  title: string;
  message: string;
  type: "info" | "success" | "warning" | "error" | "notification";
}

let toastListeners: ((toasts: Toast[]) => void)[] = [];
let toasts: Toast[] = [];
let nextToastId = 0;

function emit() {
  toastListeners.forEach((fn) => fn([...toasts]));
}

export function toast(
  titleOrMessage: string,
  messageOrType?: string,
  type: Toast["type"] = "info"
) {
  let finalTitle = stripEmojis(titleOrMessage);
  let finalMessage = stripEmojis(messageOrType ?? "");
  let finalType = messageOrType === undefined ? "info" : type;

  // If only one argument is provided: toast("Item saved successfully")
  if (messageOrType === undefined) {
    finalTitle = "";
    finalMessage = stripEmojis(titleOrMessage);
  } else if (
    messageOrType === "info" ||
    messageOrType === "success" ||
    messageOrType === "warning" ||
    messageOrType === "error"
  ) {
    finalTitle = "";
    finalMessage = stripEmojis(titleOrMessage);
    finalType = messageOrType;
  }

  const id = String(++nextToastId);
  toasts = [
    ...toasts,
    { id, title: finalTitle, message: finalMessage, type: finalType },
  ];
  emit();

  setTimeout(() => {
    toasts = toasts.filter((t) => t.id !== id);
    emit();
  }, 3500);
}

toast.success = (message: string, title: string = "") => {
  toast(title || message, title ? message : "success", "success");
};

toast.error = (message: string, title: string = "") => {
  toast(title || message, title ? message : "error", "error");
};

toast.info = (message: string, title: string = "") => {
  toast(title || message, title ? message : "info", "info");
};

toast.warning = (message: string, title: string = "") => {
  toast(title || message, title ? message : "warning", "warning");
};

toast.notification = (message: string, title: string = "") => {
  toast(title || message, title ? message : "notification", "notification");
};

export function dismissToast(id: string) {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

export function useToasts() {
  const [state, setState] = useState<Toast[]>([]);

  useEffect(() => {
    const listener = (t: Toast[]) => setState(t);
    toastListeners.push(listener);
    return () => {
      toastListeners = toastListeners.filter((l) => l !== listener);
    };
  }, []);

  return state;
}


export function ToastContainer() {
  const $ui = useAppUiText();
  const toasts = useToasts();

  if (toasts.length === 0) return null;

  return (
    <div className={alertStackClasses("top")}>
      {toasts.map((t) => {
        const hasTitle = Boolean(
          t.title &&
            t.title !== t.message &&
            t.title !== "Notification" &&
            t.title !== "Success" &&
            t.title !== "Info" &&
            t.title !== "Warning" &&
            t.title !== "Error",
        );

        return (
          <AlertCard
            key={t.id}
            motion="toast"
            variant={t.type}
            title={hasTitle ? $ui(t.title) : undefined}
            message={$ui(t.message || t.title)}
            onClose={() => dismissToast(t.id)}
            closeLabel={$ui("Close")}
            className="pointer-events-auto"
          />
        );
      })}
    </div>
  );
}
