import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useRef, useEffect, memo } from "react";
import type { EmployeeFormState } from "../../types";
import { exportEmployeeFormPdf, exportEmployeeFormWord } from "../../exports/exportEmployeeForm";
import { toast } from "@/components/Toast";
import { downloadEmployeeFormXlsx } from "../../exports/exportEmployeeFormXlsx";
import { fetchAllMovements } from "@/features/employees-hr/status-changes/services/movementService";
import { DEFAULT_ANNUAL_LEAVE_DAYS, parseAnnualLeaveDays } from "../../utils/annualLeaveDays";

interface AddEmployeeExportMenuProps {
  form: EmployeeFormState;
}

export const AddEmployeeExportMenu: React.FC<AddEmployeeExportMenuProps> = memo(
  function AddEmployeeExportMenu({ form }) {
  const $ui = useAppUiText();
    const [isOpen, setIsOpen] = useState(false);
    const [exportingWord, setExportingWord] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
      const handleClickOutside = (e: MouseEvent) => {
        if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
          setIsOpen(false);
        }
      };
      if (isOpen) document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [isOpen]);

    const handlePdf = () => {
      setIsOpen(false);
      try {
        exportEmployeeFormPdf(form);
      } catch {
        toast($ui("Export Error"), $ui("Could not generate PDF document"), "error");
      }
    };

    const handleExcel = async () => {
      setIsOpen(false);
      try {
        const employeeId = (form as any).id;
        const movements = employeeId || form.employee_code ? await fetchAllMovements().catch(() => []) : [];
        const source = {
          ...form,
          annual_leave_days: parseAnnualLeaveDays(form.annual_leave_days) ?? DEFAULT_ANNUAL_LEAVE_DAYS,
          employee_movements: movements.filter(movement => movement.employee_id === employeeId || (form.employee_code && (movement.employees as any)?.employee_code === form.employee_code)),
        };
        downloadEmployeeFormXlsx([source], `Employee_Form_${(form.employee_code || form.full_name || "Employee").replace(/[^\p{L}\p{N}_-]/gu, "_")}.xlsx`);
      } catch {
        toast($ui("Export Error"), $ui("Export Failed"), "error");
      }
    };

    const handleWord = async () => {
      setExportingWord(true);
      setIsOpen(false);
      try {
        await exportEmployeeFormWord(form);
      } catch {
        toast($ui("Export Error"), $ui("Export Failed"), "error");
      } finally {
        setExportingWord(false);
      }
    };

    return (
      <div className="relative inline-block text-left" ref={menuRef}>
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          disabled={exportingWord}
          className="px-3 py-2 rounded-xl bg-muted hover:bg-slate-200 text-foreground text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs hover:shadow-xs disabled:opacity-50"
          title={$ui("Export")}
        >
          <i className={exportingWord ? "ri-loader-4-line animate-spin text-sm" : "ri-download-2-line text-sm text-primary"} />
          <span>{exportingWord ? $ui("Exporting...") : $ui("Export")}</span>
          <i className="ri-arrow-down-s-line text-xs text-muted-foreground" />
        </button>

        {isOpen && (
          <div className="absolute left-0 bottom-full mb-2 w-56 rounded-2xl bg-white border border-border shadow-2xl z-50 p-2 animate-in fade-in zoom-in-95 duration-150">
            <div className="px-2.5 py-1.5 text-[10px] font-bold text-muted-foreground uppercase tracking-wider">{$ui("Export")}</div>
            <button type="button" onClick={handleExcel} className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-emerald-50 text-foreground hover:text-emerald-700 text-xs font-semibold flex items-center gap-2.5 transition-colors cursor-pointer">
              <div className="w-7 h-7 rounded-lg bg-emerald-100 flex items-center justify-center shrink-0"><i className="ri-file-excel-fill text-emerald-600 text-base" /></div>
              <span className="font-bold">{$ui("Export Excel")}</span>
            </button>
            <button
              type="button"
              onClick={handlePdf}
              className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-rose-50 text-foreground hover:text-rose-700 text-xs font-semibold flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <div className="w-7 h-7 rounded-lg bg-rose-100 flex items-center justify-center shrink-0">
                <i className="ri-file-pdf-fill text-rose-600 text-base" />
              </div>
              <div>
                <p className="font-bold leading-tight text-foreground">{$ui("Export PDF")}</p>
                <p className="text-[10px] text-muted-foreground">{$ui("Printable A4 Sheet")}</p>
              </div>
            </button>
            <button
              type="button"
              onClick={handleWord}
              className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-blue-50 text-foreground hover:text-blue-700 text-xs font-semibold flex items-center gap-2.5 transition-colors cursor-pointer mt-1"
            >
              <div className="w-7 h-7 rounded-lg bg-blue-100 flex items-center justify-center shrink-0">
                <i className="ri-file-word-fill text-blue-600 text-base" />
              </div>
              <div>
                <p className="font-bold leading-tight text-foreground">{$ui("Export Word (.docx)")}</p>
                <p className="text-[10px] text-muted-foreground">{$ui("Editable Document")}</p>
              </div>
            </button>
          </div>
        )}
      </div>
    );
  }
);
