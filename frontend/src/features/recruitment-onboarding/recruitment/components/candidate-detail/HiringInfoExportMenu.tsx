import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useRef, useEffect, memo } from "react";
import type { Candidate } from "../../types";
import { exportHiringInfoPdf } from "../../exports/exportHiringInfoPdf";
import { exportHiringInfoWord } from "../../exports/exportHiringInfoWord";

interface HiringInfoExportMenuProps {
  candidate: Candidate;
}

export const HiringInfoExportMenu: React.FC<HiringInfoExportMenuProps> = memo(
  function HiringInfoExportMenu({ candidate }) {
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
      exportHiringInfoPdf(candidate);
    };

    const handleWord = async () => {
      setExportingWord(true);
      setIsOpen(false);
      try {
        await exportHiringInfoWord(candidate);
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
          className="px-3 py-2 rounded-sm bg-muted hover:bg-slate-200 text-foreground text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs hover:shadow-xs disabled:opacity-50"
          title={$ui("Export Hiring Information")}
        >
          <i className={exportingWord ? "ri-loader-4-line animate-spin text-sm" : "ri-download-2-line text-sm text-primary"} />
          <span>{exportingWord ? $ui("Exporting...") : $ui("Export")}</span>
          <i className="ri-arrow-down-s-line text-xs text-muted-foreground" />
        </button>

        {isOpen && (
          <div className="absolute right-0 mt-1.5 w-48 rounded-sm bg-white border border-border shadow-xl z-30 p-1.5 animate-in fade-in zoom-in-95 duration-100">
            <div className="px-2.5 py-1.5 text-[10px] font-bold text-muted-foreground uppercase tracking-wider">{$ui("Export 33-Field Record")}</div>
            <button
              type="button"
              onClick={handlePdf}
              className="w-full text-left px-2.5 py-2 rounded-sm hover:bg-rose-50 text-foreground hover:text-rose-700 text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <i className="ri-file-pdf-fill text-rose-500 text-sm" />
              <div>
                <p className="font-bold leading-tight">{$ui("Export PDF")}</p>
                <p className="text-[10px] text-muted-foreground">{$ui("Printable A4 Sheet")}</p>
              </div>
            </button>
            <button
              type="button"
              onClick={handleWord}
              className="w-full text-left px-2.5 py-2 rounded-sm hover:bg-blue-50 text-foreground hover:text-blue-700 text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <i className="ri-file-word-fill text-blue-600 text-sm" />
              <div>
                <p className="font-bold leading-tight">{$ui("Export Word (.docx)")}</p>
                <p className="text-[10px] text-muted-foreground">{$ui("Editable Document")}</p>
              </div>
            </button>
          </div>
        )}
      </div>
    );
  }
);
