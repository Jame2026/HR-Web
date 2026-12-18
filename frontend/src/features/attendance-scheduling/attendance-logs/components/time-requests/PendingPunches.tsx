import { useUiText } from "@/hooks/useUiText";
import type { TimeRequestSchedule } from "./timeRequestViewUtils";

export function PendingPunches({ pending }: { pending: TimeRequestSchedule["pending"] }) {
  const ui = useUiText();
  if (!pending?.in && !pending?.out) return null;
  return (
    <div className="mt-1 flex flex-col items-start gap-1 text-xs">
      <span className="rounded bg-amber-100 px-2 py-0.5 font-semibold text-amber-900">{ui("Pending")}</span>
      {pending.in && <span>{ui("Clock In")} · {pending.in}</span>}
      {pending.out && <span>{ui("Clock Out")} · {pending.out}</span>}
    </div>
  );
}
