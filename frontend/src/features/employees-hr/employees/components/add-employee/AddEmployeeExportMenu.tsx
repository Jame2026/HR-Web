import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useRef, useEffect, memo } from "react";
import type { EmployeeFormState } from "../../types";
import { exportHiringInfoPdf } from "@/features/recruitment-onboarding";
import { exportHiringInfoWord } from "@/features/recruitment-onboarding";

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

    const getExportPayload = () => {
      const name = form.full_name?.trim() || `${form.last_name || ""} ${form.first_name || ""}`.trim() || "Employee";
      return {
        ...form,
        id: form.employee_code || form.biometric_user_id || "NEW",
        candidate_code: form.employee_code || form.biometric_user_id || "NEW",
        full_name: name,
        job_title: form.position || form.role || "Staff",
        location: form.working_location || form.site || "",
      } as any;
    };

    const handlePdf = () => {
      setIsOpen(false);
      exportHiringInfoPdf(getExportPayload());
    };

    const handleWord = async () => {
      setExportingWord(true);
      setIsOpen(false);
      try {
        await exportHiringInfoWord(getExportPayload());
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
          title={$ui("Export 33-Field Hiring Record")}
        >
          <i className={exportingWord ? "ri-loader-4-line animate-spin text-sm" : "ri-download-2-line text-sm text-primary"} />
          <span>{exportingWord ? $ui("Exporting...") : $ui("Export")}</span>
          <i className="ri-arrow-down-s-line text-xs text-muted-foreground" />
        </button>

        {isOpen && (
          <div className="absolute left-0 bottom-full mb-2 w-56 rounded-2xl bg-white border border-border shadow-2xl z-50 p-2 animate-in fade-in zoom-in-95 duration-150">
            <div className="px-2.5 py-1.5 text-[10px] font-bold text-muted-foreground uppercase tracking-wider">{$ui("Export 33-Field Record")}</div>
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
