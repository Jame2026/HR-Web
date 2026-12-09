import { useMemo } from "react";
import CheckInAlert from "../checkin/CheckInAlert";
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

  return (
    <CheckInAlert
      open
      variant={toast.type === "success" ? "success" : "error"}
      title={parsed.title || toast.message}
      location={parsed.location || undefined}
      lateMinutes={parsed.lateMinutes}
      onClose={handleClose}
      onTap={handleClose}
    />
  );
}
