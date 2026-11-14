import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useMemo, memo } from "react";
import type { ScheduleTemplate } from "./types";
import { ScheduleTemplateTableRow } from "./ScheduleTemplateTableRow";

interface Props {
  templates: ScheduleTemplate[];
  onCreateNew: () => void;
  onEdit: (template: ScheduleTemplate) => void;
  onDelete: (id: string) => void;
  onToggleStatus: (id: string) => void;
  onDuplicate: (template: ScheduleTemplate) => void;
  onNavigateToShifts?: () => void;
  onNavigateToLateEarly?: () => void;
}

export const ScheduleTemplatesView = memo(function ScheduleTemplatesView({
  templates,
  onCreateNew,
  onEdit,
  onDelete,
  onToggleStatus,
  onDuplicate,
  onNavigateToShifts,
  onNavigateToLateEarly,
}: Props) {
  const $ui = useAppUiText();
  const [search, setSearch] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [actionMenuId, setActionMenuId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (!search.trim()) return templates;
    const q = search.toLowerCase();
    return templates.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        (t.remark && t.remark.toLowerCase().includes(q)) ||
        (t.site_name && t.site_name.toLowerCase().includes(q)) ||
        Object.values(t.days).some((d) => d.toLowerCase().includes(q))
    );
  }, [templates, search]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">{$ui("Schedule Templates")}</h2>
          <p className="text-xs text-muted-foreground mt-0.5">{$ui("Configure weekly recurring shift templates and assign staff to schedules.")}</p>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((p) => !p)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary text-primary-foreground text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer"
          >
            <span>{$ui("Schedule Templates")}</span>
            <i className={`ri-arrow-down-s-line text-sm transition-transform ${menuOpen ? "rotate-180" : ""}`} />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-60 bg-white border border-border rounded-2xl shadow-xl py-1.5 z-40 text-xs animate-in fade-in-50 zoom-in-95">
              <button
                type="button"
                onClick={() => { setMenuOpen(false); onCreateNew(); }}
                className="w-full text-left px-4 py-2.5 hover:bg-accent text-foreground flex items-center gap-2.5 font-bold cursor-pointer"
              >
                <i className="ri-add-circle-line text-emerald-600 text-base" />
                <span>{$ui("Create New Schedule Templates")}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-border shadow-2xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-border flex items-center justify-between gap-4">
          <div className="flex items-center w-full sm:max-w-md">
            <input
              type="text"
              placeholder={$ui("Search...")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full px-3.5 py-2 text-xs bg-muted border border-border rounded-l-xl focus:bg-white focus:outline-none focus:border-primary text-foreground"
            />
            <button
              type="button"
              className="px-3.5 py-2 bg-primary hover:bg-primary text-primary-foreground rounded-r-xl cursor-pointer flex items-center justify-center transition-colors"
              title={$ui("Search")}
            >
              <i className="ri-search-line text-sm" />
            </button>
          </div>
          <span className="text-xs text-muted-foreground font-semibold hidden sm:inline">
            {filtered.length} {filtered.length === 1 ? $ui("template") : $ui("templates")}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-muted text-muted-foreground font-bold border-b border-border">
                <th className="py-3 px-4 w-12 text-center">{$ui("No.")}</th>
                <th className="py-3 px-4 min-w-[240px]">{$ui("Title")}</th>
                <th className="py-3 px-4 min-w-[320px] text-center">{$ui("Schedule Template Info")}</th>
                <th className="py-3 px-4 text-center min-w-[100px]">{$ui("Day Off/Weekend")}</th>
                <th className="py-3 px-4 text-center min-w-[100px]">{$ui("Working Days")}</th>
                <th className="py-3 px-4 text-center min-w-[110px]">{$ui("Total Employee")}</th>
                <th className="py-3 px-4 min-w-[180px]">{$ui("Remark")}</th>
                <th className="py-3 px-4 text-center min-w-[100px]">{$ui("Status")}</th>
                <th className="py-3 px-4 text-center w-16">{$ui("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-muted-foreground">
                    <i className="ri-calendar-line text-3xl mb-2 block" />{$ui("No schedule templates found")}</td>
                </tr>
              ) : (
                filtered.map((item, idx) => (
                  <ScheduleTemplateTableRow
                    key={item.id}
                    item={item}
                    idx={idx}
                    actionMenuId={actionMenuId}
                    setActionMenuId={setActionMenuId}
                    onEdit={onEdit}
                    onToggleStatus={onToggleStatus}
                    onDuplicate={onDuplicate}
                    onDelete={onDelete}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
});
