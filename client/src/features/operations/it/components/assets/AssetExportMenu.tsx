import { memo, useState, useRef, useEffect } from "react";

interface AssetExportMenuProps {
  onExport?: (format: "csv" | "excel" | "json") => void;
}

export const AssetExportMenu = memo(function AssetExportMenu({
  onExport,
}: AssetExportMenuProps) {
  const [showExportMenu, setShowExportMenu] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setShowExportMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={exportRef}>
      <button
        type="button"
        onClick={() => setShowExportMenu((prev) => !prev)}
        title="Export Assets"
        className="w-7 h-7 rounded-sm border border-[#253C7D]/30 bg-white hover:bg-[#253C7D]/5 text-[#253C7D] flex items-center justify-center transition-all shadow-2xs cursor-pointer"
      >
        <i className="ri-download-cloud-2-line text-xs" />
      </button>

      {showExportMenu && (
        <div className="absolute right-0 mt-1.5 w-44 bg-white rounded-lg shadow-xl border border-slate-200 py-1.5 z-40 animate-in fade-in zoom-in-95 duration-100 text-xs">
          <div className="px-3 py-1 font-bold text-slate-400 text-[10px] uppercase tracking-wider">
            Export Data
          </div>
          <button
            type="button"
            onClick={() => {
              onExport?.("csv");
              setShowExportMenu(false);
            }}
            className="w-full px-3 py-1.5 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2"
          >
            <i className="ri-file-text-line text-emerald-600" />
            Export as CSV
          </button>
          <button
            type="button"
            onClick={() => {
              onExport?.("excel");
              setShowExportMenu(false);
            }}
            className="w-full px-3 py-1.5 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2"
          >
            <i className="ri-file-excel-line text-emerald-700" />
            Export as Excel
          </button>
          <button
            type="button"
            onClick={() => {
              onExport?.("json");
              setShowExportMenu(false);
            }}
            className="w-full px-3 py-1.5 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2"
          >
            <i className="ri-code-s-slash-line text-amber-600" />
            Export as JSON
          </button>
        </div>
      )}
    </div>
  );
});
