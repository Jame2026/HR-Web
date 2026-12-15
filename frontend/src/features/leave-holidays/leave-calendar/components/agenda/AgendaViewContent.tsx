import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { LeaveRequest } from "../../types";
import { LEAVE_TYPE_CONFIG } from "../../constants";
import { formatDateDisplay, pageWindow } from "../../dateUtils";

interface AgendaViewContentProps {
  leaves: LeaveRequest[];
  totalRows: number;
  safeAgendaPage: number;
  totalAgendaPages: number;
  setAgendaPage: (p: number) => void;
  agendaPageSize: number;
  onInspectLeave: (l: LeaveRequest) => void;
}

export const AgendaViewContent = memo(function AgendaViewContent({
  leaves,
  totalRows,
  safeAgendaPage,
  totalAgendaPages,
  setAgendaPage,
  agendaPageSize,
  onInspectLeave,
}: AgendaViewContentProps) {
  const $ui = useAppUiText();
  if (totalRows === 0) {
    return (
      <div className="text-center py-20 bg-white rounded-3xl border border-border shadow-2xs">
        <div className="w-14 h-14 bg-muted text-muted-foreground rounded-2xl flex items-center justify-center text-3xl mx-auto mb-3">
          <i className="ri-list-check" />
        </div>
        <h3 className="text-base font-bold text-foreground">{$ui("No Scheduled Leaves Found")}</h3>
        <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">{$ui("No absence records match the active search query or selected department filters.")}</p>
      </div>
    );
  }

  const pageStart = (safeAgendaPage - 1) * agendaPageSize + 1;
  const pageEnd = Math.min(safeAgendaPage * agendaPageSize, totalRows);

  return (
    <div className="bg-white rounded-3xl border border-border shadow-2xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-border bg-muted text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
              <th className="px-5 py-3.5">{$ui("Employee")}</th>
              <th className="px-5 py-3.5">{$ui("Leave Type")}</th>
              <th className="px-5 py-3.5">{$ui("Dates")}</th>
              <th className="px-5 py-3.5">{$ui("Days")}</th>
              <th className="px-5 py-3.5">{$ui("Status")}</th>
              <th className="px-5 py-3.5">{$ui("Reason")}</th>
              <th className="px-5 py-3.5 text-right">{$ui("Inspect")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {leaves.map((l) => {
              const cfg = LEAVE_TYPE_CONFIG[l.leave_type] || LEAVE_TYPE_CONFIG.annual;

              return (
                <tr
                  key={l.id}
                  onClick={() => onInspectLeave(l)}
                  className="hover:bg-accent transition-colors cursor-pointer"
                >
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary/10 text-primary font-bold text-xs flex items-center justify-center shrink-0">
                        {l.employees?.first_name?.[0]}
                        {l.employees?.last_name?.[0]}
                      </div>
                      <div>
                        <p className="font-extrabold text-foreground text-xs sm:text-[13px]">
                          {l.employees?.last_name} {l.employees?.first_name}
                        </p>
                        <p className="text-[11px] text-muted-foreground font-medium">
                          {l.employees?.role || $ui("Staff")}{" "}{$ui("&middot;")}{" "}{l.employees?.department || $ui("General")}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold ${cfg.bg}`}>
                      <i className={cfg.icon} />
                      {$ui(cfg.label)}
                    </span>
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap font-medium text-foreground">
                    {formatDateDisplay(l.start_date)}{" "}{$ui("&rarr;")}{" "}{formatDateDisplay(l.end_date)}
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <span className="font-extrabold text-foreground bg-muted px-2 py-0.5 rounded-md">
                      {l.days} {l.days === 1 ? $ui("day") : $ui("days")}
                    </span>
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${
                        ({
                          approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
                          recorded: "bg-sky-50 text-sky-700 border-sky-200",
                        } as Record<string, string>)[l.status] ?? "bg-amber-50 text-amber-700 border-amber-200"
                      }`}
                    >
                      {l.status}
                    </span>
                  </td>

                  <td className="px-5 py-3.5 text-muted-foreground max-w-xs truncate">
                    {l.reason || "—"}
                  </td>

                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onInspectLeave(l);
                      }}
                      className="p-1.5 text-muted-foreground hover:text-primary hover:bg-accent rounded-lg transition-colors cursor-pointer"
                    >
                      <i className="ri-eye-line text-sm" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination Bar */}
      <div className="p-4 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
        <p>{$ui("Showing")}<span className="font-bold text-foreground">{pageStart}</span>{" "}{$ui("to")}{" "}
          <span className="font-bold text-foreground">{pageEnd}</span>{" "}{$ui("of")}{" "}
          <span className="font-bold text-foreground">{totalRows}</span>{$ui("records")}</p>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setAgendaPage(Math.max(1, safeAgendaPage - 1))}
            disabled={safeAgendaPage <= 1}
            className="p-1.5 rounded-lg border border-border hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <i className="ri-arrow-left-s-line" />
          </button>

          {pageWindow(safeAgendaPage, totalAgendaPages).map((p, idx) =>
            p === "..." ? (
              <span key={`ellipsis-${idx}`} className="px-2 text-muted-foreground font-bold">
                ...
              </span>
            ) : (
              <button
                key={`page-${p}`}
                onClick={() => setAgendaPage(Number(p))}
                className={`min-w-[28px] h-7 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  safeAgendaPage === p
                    ? "bg-primary text-primary-foreground"
                    : "border border-border hover:bg-accent text-foreground"
                }`}
              >
                {p}
              </button>
            )
          )}

          <button
            onClick={() => setAgendaPage(Math.min(totalAgendaPages, safeAgendaPage + 1))}
            disabled={safeAgendaPage >= totalAgendaPages}
            className="p-1.5 rounded-lg border border-border hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <i className="ri-arrow-right-s-line" />
          </button>
        </div>
      </div>
    </div>
  );
});
