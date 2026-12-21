import { useUiText as useAppUiText } from "@/hooks/useUiText";
interface NssfToolbarProps {
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  statusFilter: "all" | "registered" | "unregistered";
  setStatusFilter: (s: "all" | "registered" | "unregistered") => void;
  onOpenImport: () => void;
  onExportXLSX: () => void;
  onExportPDF: () => void;
  exportLoading: "xlsx" | "pdf" | null;
}

export function NssfToolbar({
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter,
  onOpenImport,
  onExportXLSX,
  onExportPDF,
  exportLoading,
}: NssfToolbarProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white rounded-2xl border border-border shadow-2xs p-4 flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
      <div className="flex items-center gap-2 flex-1 flex-wrap">
        {/* Search */}
        <div className="relative flex-1 min-w-[220px] max-w-xs">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={$ui("Search by name, ID, NSSF number…")}
            className="w-full pl-8 pr-3 py-2 text-xs border border-border rounded-xl focus:outline-none focus:border-primary bg-muted"
          />
        </div>

        {/* Status Filter */}
        <div className="flex items-center bg-muted p-0.5 rounded-xl border border-border">
          {(["all", "registered", "unregistered"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all capitalize cursor-pointer ${
                statusFilter === s ? "bg-white text-primary shadow-xs" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {s === "all" ? $ui("All") : s === "registered" ? $ui("Registered") : $ui("Pending")}
            </button>
          ))}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-2 flex-shrink-0">
        <button
          type="button"
          onClick={onOpenImport}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-primary text-primary-foreground text-xs font-semibold rounded-xl hover:bg-[#1e3167] transition-colors cursor-pointer shadow-xs"
        >
          <i className="ri-upload-cloud-2-line" />{$ui("Import")}</button>

        <button
          type="button"
          onClick={onExportPDF}
          disabled={exportLoading === "pdf"}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-white border border-border text-xs font-semibold text-foreground rounded-xl hover:bg-accent transition-colors cursor-pointer shadow-xs disabled:opacity-50"
        >
          {exportLoading === "pdf" ? (
            <span className="w-3 h-3 border border-gray-500 border-t-transparent rounded-full animate-spin" />
          ) : (
            <i className="ri-file-pdf-2-line text-rose-500" />
          )}
          PDF
        </button>

        <button
          type="button"
          onClick={onExportXLSX}
          disabled={exportLoading === "xlsx"}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-white border border-border text-xs font-semibold text-foreground rounded-xl hover:bg-accent transition-colors cursor-pointer shadow-xs disabled:opacity-50"
        >
          {exportLoading === "xlsx" ? (
            <span className="w-3 h-3 border border-gray-500 border-t-transparent rounded-full animate-spin" />
          ) : (
            <i className="ri-file-excel-2-line text-green-600" />
          )}
          Excel
        </button>

      </div>
    </div>
  );
}
