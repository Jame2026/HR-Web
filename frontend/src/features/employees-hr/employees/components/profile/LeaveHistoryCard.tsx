import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { formatDMY } from "../../dateUtils";

interface LeaveHistoryCardProps {
  leaveRequests: any[];
}

export const LeaveHistoryCard = memo(function LeaveHistoryCard({
  leaveRequests,
}: LeaveHistoryCardProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white rounded-2xl border border-border p-6">
      <h2 className="text-lg font-bold text-[#1A1A1A] mb-4">{$ui("Leave History")}</h2>
      {leaveRequests.length > 0 ? (
        <div className="border border-border rounded-xl overflow-x-auto">
          <div className="min-w-[480px]">
            <div className="grid grid-cols-4 bg-muted px-4 py-2.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              <span>{$ui("Type")}</span>
              <span>{$ui("Dates")}</span>
              <span>{$ui("Status")}</span>
              <span>{$ui("Requested")}</span>
            </div>
            {leaveRequests.map((l) => (
              <div key={l.id} className="grid grid-cols-4 px-4 py-3 border-t border-gray-50 text-[13px]">
                <span className="capitalize">{l.leave_type}</span>
                <span className="text-foreground">
                  {formatDMY(l.start_date)} - {formatDMY(l.end_date)}
                </span>
                <span
                  className={`capitalize font-medium ${
                    ({
                      approved: "text-green-600",
                      recorded: "text-sky-600",
                      pending: "text-amber-600",
                    } as Record<string, string>)[l.status] ?? "text-red-500"
                  }`}
                >
                  {l.status}
                </span>
                <span className="text-muted-foreground">{formatDMY(l.created_at)}</span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-[13px] text-muted-foreground">{$ui("No leave requests on record.")}</p>
      )}
    </div>
  );
});
