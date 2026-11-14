import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useRef } from "react";
import type { DisciplinaryRecord } from "../types";
import { formatDateDMY, formatMultilinePreview } from "../utils/formatters";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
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
  const [menuOpen, setMenuOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const emp = r.employees;
  const warningType = r.warning_type || r.type || "Warning";
  const warningDate = formatDateDMY(r.warning_date || r.incident_date);
  const violationText = formatMultilinePreview(r.description);
  const promiseText = formatMultilinePreview(r.employee_promise);
  const isVoided = r.status === "voided" || r.status === "void";

  return (
    <tr
      onClick={() => onSelectRecord(r)}
      className="hover:bg-accent transition-colors cursor-pointer group"
    >
      <td className="px-4 py-3 text-muted-foreground font-semibold align-top">{index}</td>

      <td className="px-4 py-3 font-semibold text-foreground whitespace-nowrap align-top">
        {warningType}
      </td>

      <td className="px-4 py-3 text-foreground font-medium whitespace-nowrap align-top">
        {warningDate}
      </td>

      {/* Employee */}
      <td className="px-4 py-3 whitespace-nowrap align-top">
        <div className="flex items-center gap-2.5">
          {emp?.avatar_url ? (
            <img
              src={emp.avatar_url}
              alt=""
              className="w-9 h-9 rounded-full object-cover shrink-0 border border-border"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-black shrink-0">
              {emp ? (emp.last_name?.[0] || emp.first_name?.[0] || "?") : "?"}
            </div>
          )}
          <div>
            <p className="font-bold text-foreground group-hover:text-primary transition-colors leading-tight">
              {emp ? formatKhmerFullName(emp) : "—"}
            </p>
            {emp?.employee_id && (
              <span className="inline-block mt-0.5 font-mono text-[10px] font-bold px-1.5 py-0.2 rounded border border-border text-foreground bg-white">
                {emp.employee_id}
              </span>
            )}
          </div>
        </div>
      </td>

      {/* Description of Violation */}
      <td className="px-4 py-3 max-w-xs align-top">
        <div className="text-foreground whitespace-pre-line line-clamp-3 leading-relaxed font-['Kantumruy_Pro',sans-serif]" title={$ui(violationText)}>
          {$ui(violationText)}
        </div>
      </td>

      {/* Employee Promise */}
      <td className="px-4 py-3 max-w-xs align-top">
        <div className="text-foreground whitespace-pre-line line-clamp-3 leading-relaxed font-['Kantumruy_Pro',sans-serif]" title={$ui(promiseText)}>
          {$ui(promiseText)}
        </div>
      </td>

      {/* Status */}
      <td className="px-4 py-3 text-center whitespace-nowrap align-top">
        {isVoided ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-200 text-foreground">{$ui("Voided")}</span>
        ) : (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-[#20B2AA] text-white">{$ui("Recorded")}</span>
        )}
      </td>

      {/* Action Settings Menu */}
      <td
        className="px-4 py-3 text-right whitespace-nowrap relative align-top"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          ref={buttonRef}
          type="button"
          onClick={() => setMenuOpen(!menuOpen)}
          className={`w-7 h-7 inline-flex items-center justify-center rounded cursor-pointer transition-colors ${
            menuOpen
              ? "bg-primary text-primary-foreground border border-primary"
              : "border border-sky-500 text-sky-500 hover:bg-sky-50"
          }`}
          title={$ui("Settings")}
        >
          <i className="ri-settings-3-line text-sm" />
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
