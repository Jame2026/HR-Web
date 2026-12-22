import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useContext, useState, useRef } from "react";
import { badgeStyle, StatusPreferences } from "@/features/attendance-scheduling/attendance-logs/components/attendanceStatusPreferences";
import type { ColumnName } from "@/features/attendance-scheduling/attendance-logs/components/recordAppearance";
import type { ComplaintSuggestion, ComplaintStatus } from "../types";
import { COMPLAINT_STATUS_CONFIG } from "../constants";
import { formatDMY } from "@/features/employees-hr/employees/dateUtils";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { ComplaintRowMenu } from "./ComplaintRowMenu";

interface ComplaintTableRowProps {
  r: ComplaintSuggestion;
  index: number;
  onSelect: (item: ComplaintSuggestion) => void;
  onEdit: (record: ComplaintSuggestion) => void;
  onDelete: (id: string) => void;
  onUpdateStatus: (id: string, status: ComplaintStatus) => void;
  onPreview: (url: string, name: string) => void;
}

const STATUS_PREF_KEY: Record<ComplaintStatus, "Pending" | "In Review" | "Resolved" | "Dismissed"> = {
  pending: "Pending",
  in_review: "In Review",
  resolved: "Resolved",
  dismissed: "Dismissed",
};

export const ComplaintTableRow = memo(function ComplaintTableRow({
  r,
  index,
  onSelect,
  onEdit,
  onDelete,
  onUpdateStatus,
  onPreview,
}: ComplaintTableRowProps) {
  const $ui = useAppUiText();
  const preferences = useContext(StatusPreferences);
  const showColumn = (name: ColumnName) => !preferences.hiddenColumns?.includes(name);
  const [menuOpen, setMenuOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const statusCfg = COMPLAINT_STATUS_CONFIG[r.status] ?? COMPLAINT_STATUS_CONFIG.pending;
  const prefKey = STATUS_PREF_KEY[r.status] ?? "Pending";
  const statusLabel = preferences.labels?.[prefKey] || $ui(statusCfg.label);
  const customBadgeStyle = badgeStyle(preferences[prefKey]);

  const filedBy =
    r.show_identity === false
      ? "Anonymous"
      : r.employees
      ? formatKhmerFullName(r.employees) || "—"
      : "—";

  return (
    <tr className="hover:bg-accent transition-colors group">
      {/* 1. No. */}
      {showColumn("No.") && <td className="py-3.5 px-3 text-center text-muted-foreground font-medium">{index}</td>}

      {/* 2. Filing Date */}
      {showColumn("Filing Date") && <td className="py-3.5 px-4 whitespace-nowrap text-foreground font-mono">
        {$ui(formatDMY(r.entry_date))}
      </td>}

      {/* 3. Filed by */}
      {showColumn("Filed by") && <td className="py-3.5 px-4">
        <span className={`font-medium ${r.show_identity === false ? "text-amber-600 italic" : "text-foreground"}`}>
          {filedBy}
        </span>
      </td>}

      {/* 4. Subject */}
      {showColumn("Subject") && <td className="py-3.5 px-4 max-w-[240px]">
        <button
          type="button"
          onClick={() => onSelect(r)}
          className="text-left font-medium text-foreground hover:text-primary truncate block w-full cursor-pointer"
          title={r.subject}
        >
          {r.subject || "—"}
        </button>
      </td>}

      {/* 5. Complaint/Suggestion To */}
      {showColumn("Complaint/Suggestion To") && <td className="py-3.5 px-4 max-w-[200px] text-foreground truncate" title={r.target_to}>
        {r.target_to || "—"}
      </td>}

      {/* 6. Status */}
      {showColumn("Status") && <td className="py-3.5 px-4 whitespace-nowrap">
        <div className="relative inline-block">
          {customBadgeStyle ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5" style={customBadgeStyle}>
              {statusLabel}
            </span>
          ) : (
            <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full border ${statusCfg.bg} ${statusCfg.text} ${statusCfg.border}`}>
              <i className={`${statusCfg.icon} text-[10px]`} />
              {statusLabel}
            </span>
          )}
          <select
            value={r.status}
            onChange={(e) => onUpdateStatus(r.id, e.target.value as ComplaintStatus)}
            className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
            title={$ui("Change status")}
          >
            <option value="pending">{$ui("Pending Review")}</option>
            <option value="in_review">{$ui("Under Review")}</option>
            <option value="resolved">{$ui("Resolved")}</option>
            <option value="dismissed">{$ui("Dismissed")}</option>
          </select>
        </div>
      </td>}

      {/* 7. Comment */}
      {showColumn("Comment") && <td className="py-3.5 px-4 max-w-[220px]">
        <span className="text-foreground truncate block" title={r.remark || r.details}>
          {r.remark || r.details?.replace(/<[^>]*>?/gm, "") || "—"}
        </span>
      </td>}

      {/* 8. Settings Action Menu (Always Visible) */}
      <td className="py-2.5 px-3 text-center whitespace-nowrap w-14 relative" onClick={(e) => e.stopPropagation()}>
        <button
          ref={buttonRef}
          type="button"
          onClick={() => setMenuOpen(!menuOpen)}
          className={`h-6 w-11 rounded-[3px] inline-flex items-center justify-center gap-1 cursor-pointer transition-colors shadow-2xs ${
            menuOpen
              ? "bg-primary text-primary-foreground border border-primary"
              : "bg-white text-primary border border-primary hover:bg-accent"
          }`}
          title={$ui("Row Options")}
        >
          <i className="ri-settings-3-fill text-xs" />
          <i className="ri-arrow-down-s-line text-[11px]" />
        </button>

        <ComplaintRowMenu
          isOpen={menuOpen}
          onClose={() => setMenuOpen(false)}
          buttonRef={buttonRef}
          record={r}
          onView={onSelect}
          onEdit={onEdit}
          onDelete={onDelete}
          onPreview={onPreview}
        />
      </td>
    </tr>
  );
});
