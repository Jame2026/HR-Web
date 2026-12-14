import { useMemo } from "react";
import { ExpandableToast } from "@/components/ExpandableToast";
import { alertStackClasses } from "@/components/alerts";
import type { CheckInDataReturn } from "../../hooks/useCheckInData";

interface AttendanceToastProps {
  toast: NonNullable<CheckInDataReturn["toast"]>;
  onClose?: () => void;
}

export function AttendanceToast({ toast, onClose }: AttendanceToastProps) {
  const parsed = useMemo(() => {
    const raw = toast.message;
    const distance = raw.match(/\(📍\s*([^)]+)\)/)?.[1]?.trim() || "";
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

  const handleClose = onClose ?? (() => {});

  const bodyParts = [parsed.location];
  if (parsed.lateMinutes && parsed.lateMinutes > 0) {
    bodyParts.push(`Late by ${parsed.lateMinutes}m`);
  }
  const body = bodyParts.filter(Boolean).join(" · ") || undefined;

  return (
    <div className={alertStackClasses("top")}>
      <div className="pointer-events-auto">
        <ExpandableToast
        status={toast.type === "success" ? "success" : "error"}
        title={parsed.title || toast.message}
        body={body}
        duration={5000}
        autoDismiss
        defaultExpanded={false}
        onClose={handleClose}
        />
      </div>
    </div>
  );
}