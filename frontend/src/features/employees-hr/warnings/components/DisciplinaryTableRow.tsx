import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useContext, useState, useRef } from "react";
import { badgeStyle, StatusPreferences } from "@/features/attendance-scheduling/attendance-logs/components/attendanceStatusPreferences";
import type { ColumnName } from "@/features/attendance-scheduling/attendance-logs/components/recordAppearance";
import type { DisciplinaryRecord } from "../types";
import { formatDateDMY, formatMultilinePreview } from "../utils/formatters";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { DefaultAvatarSvg } from "@/components/DefaultAvatarSvg";
import { WarningRowMenu } from "./WarningRowMenu";

interface DisciplinaryTableRowProps {
  record: DisciplinaryRecord;
  index: number;
  onSelectRecord: (record: DisciplinaryRecord) => void;
  onEditRecord?: (record: DisciplinaryRecord) => void;
  onVoidRecord?: (record: DisciplinaryRecord) => void;
  onDeleteRecord?: (record: DisciplinaryRecord) => void;
}

export const DisciplinaryTableRow = memo(function DisciplinaryTableRow({
  record: r,
  index,
  onSelectRecord,
  onEditRecord,
  onVoidRecord,
  onDeleteRecord,
}: DisciplinaryTableRowProps) {
  const $ui = useAppUiText();
  const preferences = useContext(StatusPreferences);
  const { hiddenColumns } = preferences;
  const showColumn = (name: ColumnName) => name === "Employee" || !hiddenColumns?.includes(name);
  const [menuOpen, setMenuOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const emp = r.employees;
  const warningType = r.warning_type || r.type || "Warning";
  const warningDate = formatDateDMY(r.warning_date || r.incident_date);
  const violationText = formatMultilinePreview(r.description);
  const promiseText = formatMultilinePreview(r.employee_promise);
  const isVoided = r.status === "voided" || r.status === "void";
  const statusKey = isVoided ? "Voided" : "Recorded";
  const statusLabel = preferences.labels?.[statusKey] || $ui(statusKey);
  const customBadgeStyle = badgeStyle(preferences[statusKey]);

  return (
    <tr
      onClick={() => onSelectRecord(r)}
      className="hover:bg-accent transition-colors cursor-pointer group"
    >
      {showColumn("No.") && <td className="px-4 py-3.5 text-center text-muted-foreground font-medium align-middle">{index}</td>}

      {showColumn("Warning Type") && <td className="px-4 py-3.5 font-medium text-foreground whitespace-nowrap align-middle">
        {warningType}
      </td>}

      {showColumn("Warning Date") && <td className="px-4 py-3.5 text-foreground whitespace-nowrap align-middle">
        {warningDate}
      </td>}

      {/* Employee */}
      <td className="px-4 py-3.5 whitespace-nowrap align-middle">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full overflow-hidden bg-muted border border-border shrink-0 flex items-center justify-center">
            {emp?.avatar_url && !avatarError ? (
              <img
                src={emp.avatar_url}
                alt=""
                onError={() => setAvatarError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <DefaultAvatarSvg />
            )}
          </div>
          <div>
            <p className="font-semibold text-foreground group-hover:text-primary transition-colors leading-tight">
              {emp ? formatKhmerFullName(emp) : "—"}
            </p>
            {emp?.employee_id && (
              <span className="mt-1 inline-flex items-center gap-1 rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[11px] font-medium text-foreground">
                <i className="ri-global-line text-[11px] text-muted-foreground" aria-hidden="true" />
                {emp.employee_id}
              </span>
            )}
          </div>
        </div>
      </td>

      {/* Description of Violation */}
      {showColumn("Description of Violation") && <td className="px-4 py-3.5 max-w-xs align-middle">
        <div className="text-foreground whitespace-pre-line line-clamp-3 leading-relaxed font-sans" title={$ui(violationText)}>
          {$ui(violationText)}
        </div>
      </td>}

      {/* Employee Promise */}
      {showColumn("Employee Promise") && <td className="px-4 py-3.5 max-w-xs align-middle">
        <div className="text-foreground whitespace-pre-line line-clamp-3 leading-relaxed font-sans" title={$ui(promiseText)}>
          {$ui(promiseText)}
        </div>
      </td>}

      {/* Status */}
      {showColumn("Status") && <td className="px-4 py-3.5 text-center whitespace-nowrap align-middle">
        {customBadgeStyle ? (
          <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-semibold" style={customBadgeStyle}>
            {statusLabel}
          </span>
        ) : isVoided ? (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded text-xs font-semibold bg-slate-200 text-foreground">{statusLabel}</span>
        ) : (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded text-xs font-semibold bg-[#20B2AA] text-white">{statusLabel}</span>
        )}
      </td>}

      {/* Action Settings Menu */}
      <td
        className="px-3 py-3.5 text-center whitespace-nowrap relative align-middle"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          ref={buttonRef}
          type="button"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label={$ui("Row actions")}
          className="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          title={$ui("Settings")}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <circle cx="12" cy="5" r="2" />
            <circle cx="12" cy="12" r="2" />
            <circle cx="12" cy="19" r="2" />
          </svg>
        </button>

        <WarningRowMenu
          isOpen={menuOpen}
          onClose={() => setMenuOpen(false)}
          buttonRef={buttonRef}
          record={r}
          onView={onSelectRecord}
          onEdit={onEditRecord}
          onVoid={onVoidRecord}
          onDelete={onDeleteRecord}
        />
      </td>
    </tr>
  );
});
