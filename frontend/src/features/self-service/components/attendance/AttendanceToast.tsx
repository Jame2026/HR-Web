import { MapPinIcon } from "@heroicons/react/24/outline";
import { useMemo } from "react";
import { AlertCard, alertStackClasses } from "@/components/alerts";
import type { CheckInDataReturn } from "../../hooks/useCheckInData";

interface AttendanceToastProps {
  toast: NonNullable<CheckInDataReturn["toast"]>;
  onClose?: () => void;
}

export function AttendanceToast({ toast, onClose }: AttendanceToastProps) {
  const parsed = useMemo(() => {
    const raw = toast.message;
    const distance = raw.match(/\((\d+(?:\.\d+)?m from (?:[^()]|\([^()]*\))*)\)/)?.[1]?.trim() || "";
    const late = raw.match(/Late by (\d+)m/i);
    const lateMinutes = late ? Number(late[1]) : undefined;

    const [head, ...rest] = raw.replace(/\(.*?\)/g, "").split(/\s*—\s*/);
    const extra = rest
      .map((part) => part.trim())
      .filter((part) => /worked$|min early$|within grace period$/i.test(part))
      .join(" · ");

    return {
      title: head
        .replace(/\s+at\s+/i, " · ")
        .replace(/\s+/g, " ")
        .trim(),
      location: [distance, extra].filter(Boolean).join(" · "),
      lateMinutes,
    };
  }, [toast.message]);

  const bodyParts = [parsed.location];
  if (parsed.lateMinutes && parsed.lateMinutes > 0) {
    bodyParts.push(`Late by ${parsed.lateMinutes}m`);
  }
  const body = bodyParts.filter(Boolean).join(" · ") || undefined;

  return (
    <div className={alertStackClasses("top")}>
      <AlertCard
        variant={toast.type === "success" ? "success" : "error"}
        title={parsed.title || toast.message}
        message={parsed.location && body ? <span className="inline-flex items-center gap-1"><MapPinIcon className="size-4 shrink-0" aria-hidden="true" />{body}</span> : body}
        onClose={onClose}
      />
    </div>
  );
}