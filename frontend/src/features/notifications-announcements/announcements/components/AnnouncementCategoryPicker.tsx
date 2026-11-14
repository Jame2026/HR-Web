import { uiText as appUiText } from "@/i18n/ui-text";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useRef, useEffect } from "react";
import type { AnnouncementFormState } from "../types";
import { CATEGORY_CONFIG } from "../constants";

interface AnnouncementCategoryPickerProps {
  form: AnnouncementFormState;
  setForm: React.Dispatch<React.SetStateAction<AnnouncementFormState>>;
}

export const AnnouncementCategoryPicker = memo(function AnnouncementCategoryPicker({
  form,
  setForm,
}: AnnouncementCategoryPickerProps) {
  const $ui = useAppUiText();
  const [open, setOpen] = useState(false);
  const [categorySearch, setCategorySearch] = useState("");
  const [customCategory, setCustomCategory] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const getCategoryDisplay = (catKey: string) => {
    if (CATEGORY_CONFIG[catKey]) return CATEGORY_CONFIG[catKey];
    return {
      label: catKey || "General Notice",
      desc: "Custom Announcement Category",
      icon: "ri-price-tag-3-line",
      bg: "bg-muted border-border",
      color: "text-foreground",
    };
  };

  const current = getCategoryDisplay(form.category);

  return (
    <div className="relative" ref={dropdownRef}>
      <label className="text-[11px] font-extrabold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Announcement Category")}<span className="text-rose-500">*</span>
      </label>

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full px-3.5 py-2.5 bg-muted hover:bg-white border rounded-xl text-xs text-left font-semibold flex items-center justify-between gap-2 transition-all cursor-pointer ${
          open ? "border-primary ring-2 ring-primary/10 bg-white" : "border-border hover:border-input"
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-sm shrink-0 ${current.bg} ${current.color}`}>
            <i className={current.icon} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-foreground truncate">{$ui(current.label)}</p>
            <p className="text-[10px] text-muted-foreground truncate">{current.desc}</p>
          </div>
        </div>
        <i className={`ri-arrow-down-s-line text-muted-foreground text-base transition-transform duration-200 shrink-0 ${open ? "rotate-180 text-primary" : ""}`} />
      </button>

      {open && (
        <div className="absolute top-full left-0 right-0 mt-1.5 bg-white border border-border rounded-2xl shadow-xl z-50 p-2 space-y-1.5 max-h-72 overflow-y-auto animate-in fade-in zoom-in-95 duration-100">
          <div className="relative">
            <i className="ri-search-line absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
            <input
              type="text"
              value={categorySearch}
              onChange={(e) => setCategorySearch(e.target.value)}
              placeholder={$ui("Filter category...")}
              className="w-full pl-7 pr-3 py-1.5 bg-muted border border-border rounded-lg text-xs font-medium focus:outline-none focus:border-primary"
            />
          </div>

          <div className="space-y-1 max-h-44 overflow-y-auto">
            {Object.entries(CATEGORY_CONFIG)
              .filter(([_, cfg]) => (cfg.label.toLowerCase().includes(categorySearch.toLowerCase()) || appUiText(cfg.label).toLowerCase().includes(categorySearch.toLowerCase())))
              .map(([key, cfg]) => {
                const isSelected = form.category === key;
                return (
                  <div
                    key={key}
                    onClick={() => {
                      setForm((prev) => ({ ...prev, category: key }));
                      setOpen(false);
                    }}
                    className={`p-2 rounded-xl flex items-center justify-between gap-2 cursor-pointer transition-colors text-xs ${
                      isSelected ? "bg-primary/10 text-primary" : "hover:bg-accent text-foreground"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-sm shrink-0 ${cfg.bg} ${cfg.color}`}>
                        <i className={cfg.icon} />
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-foreground truncate">{$ui(cfg.label)}</p>
                        <p className="text-[10px] text-muted-foreground truncate">{cfg.desc}</p>
                      </div>
                    </div>
                    {isSelected && <i className="ri-checkbox-circle-fill text-primary text-sm shrink-0" />}
                  </div>
                );
              })}
          </div>

          <div className="pt-2 border-t border-border bg-muted p-2 rounded-xl space-y-1">
            <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">{$ui("Or Type Custom Category:")}</label>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (customCategory.trim()) {
                      setForm((prev) => ({ ...prev, category: customCategory.trim() }));
                      setCustomCategory("");
                      setOpen(false);
                    }
                  }
                }}
                placeholder={$ui("e.g. Training, Wellness...")}
                className="flex-1 px-2.5 py-1.5 bg-white border border-border rounded-lg text-xs font-semibold focus:outline-none focus:border-primary"
              />
              <button
                type="button"
                onClick={() => {
                  if (customCategory.trim()) {
                    setForm((prev) => ({ ...prev, category: customCategory.trim() }));
                    setCustomCategory("");
                    setOpen(false);
                  }
                }}
                disabled={!customCategory.trim()}
                className="px-3 py-1.5 bg-primary hover:bg-primary text-primary-foreground text-xs font-bold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >{$ui("Set")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
