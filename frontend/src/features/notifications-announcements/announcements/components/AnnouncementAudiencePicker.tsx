import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useRef, useEffect } from "react";
import { api } from "@/shared/lib/apiClient";
import type { AnnouncementFormState } from "../types";
import { AUDIENCE_CONFIG } from "../constants";

interface AnnouncementAudiencePickerProps {
  form: AnnouncementFormState;
  setForm: React.Dispatch<React.SetStateAction<AnnouncementFormState>>;
}

export const AnnouncementAudiencePicker = memo(function AnnouncementAudiencePicker({
  form,
  setForm,
}: AnnouncementAudiencePickerProps) {
  const $ui = useAppUiText();
  const [open, setOpen] = useState(false);
  const [roles, setRoles] = useState<{ id: number; name: string; color?: string }[]>([]);
  const [audienceSearch, setAudienceSearch] = useState("");
  const [customAudience, setCustomAudience] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.get<{ roles: { id: number; name: string; color?: string }[] }>("/employees/directory-metadata")
      .then((data) => setRoles(data.roles || []))
      .catch((error) => console.error("Failed to load announcement audience roles:", error));
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const getAudienceDisplay = (val: string) => {
    if (val === "all") return { label: "All Staff (Everyone)", icon: "ri-global-line", color: "#253C7D" };
    if (val === "hq") return { label: "HQ Staff Only", icon: "ri-building-line", color: "#475569" };
    if (val === "management") return { label: "Management Only", icon: "ri-shield-user-line", color: "#7C3AED" };
    const matchedRole = roles.find((r) => r.name.toLowerCase() === val.toLowerCase() || String(r.id) === val);
    if (matchedRole) return { label: `Role: ${matchedRole.name}`, icon: "ri-user-star-line", color: matchedRole.color || "#253C7D" };
    return { label: `Target: ${val}`, icon: "ri-user-settings-line", color: "#253C7D" };
  };

  const current = getAudienceDisplay(form.visible_to);

  return (
    <div className="relative" ref={dropdownRef}>
      <label className="text-[11px] font-extrabold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Target Audience Visibility")}</label>

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full px-3.5 py-2.5 bg-muted hover:bg-white border rounded-xl text-xs text-left font-semibold flex items-center justify-between gap-2 transition-all cursor-pointer ${
          open ? "border-primary ring-2 ring-primary/10 bg-white" : "border-border hover:border-input"
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center text-sm shrink-0" style={{ color: current.color }}>
            <i className={current.icon} />
          </div>
          <p className="text-xs font-bold text-foreground truncate">{$ui(current.label)}</p>
        </div>
        <i className={`ri-arrow-down-s-line text-muted-foreground text-base transition-transform duration-200 shrink-0 ${open ? "rotate-180 text-primary" : ""}`} />
      </button>

      {open && (
        <div className="absolute top-full left-0 right-0 mt-1.5 bg-white border border-border rounded-2xl shadow-xl z-50 p-2 space-y-1.5 max-h-72 overflow-y-auto animate-in fade-in zoom-in-95 duration-100">
          <div className="relative">
            <i className="ri-search-line absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
            <input
              type="text"
              value={audienceSearch}
              onChange={(e) => setAudienceSearch(e.target.value)}
              placeholder={$ui("Search audience...")}
              className="w-full pl-7 pr-3 py-1.5 bg-muted border border-border rounded-lg text-xs font-medium focus:outline-none focus:border-primary"
            />
          </div>

          <div className="space-y-1 max-h-44 overflow-y-auto">
            {Object.entries(AUDIENCE_CONFIG).map(([key, cfg]) => (
              <div
                key={key}
                onClick={() => { setForm((prev) => ({ ...prev, visible_to: key })); setOpen(false); }}
                className={`p-2 rounded-xl flex items-center justify-between cursor-pointer transition-colors text-xs ${form.visible_to === key ? "bg-primary/10 text-primary font-bold" : "hover:bg-accent text-foreground font-semibold"}`}
              >
                <span>{$ui(cfg.label)}</span>
                {form.visible_to === key && <i className="ri-checkbox-circle-fill text-primary" />}
              </div>
            ))}

            {roles.length > 0 && (
              <div className="pt-1.5 border-t border-border">
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider px-2 py-1">{$ui("By Organizational Role")}</p>
                {roles.filter((r) => r.name.toLowerCase().includes(audienceSearch.toLowerCase())).map((r) => (
                  <div
                    key={r.id}
                    onClick={() => { setForm((prev) => ({ ...prev, visible_to: r.name })); setOpen(false); }}
                    className={`p-2 rounded-xl flex items-center justify-between cursor-pointer transition-colors text-xs ${form.visible_to === r.name ? "bg-primary/10 text-primary font-bold" : "hover:bg-accent text-foreground font-semibold"}`}
                  >
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: r.color || "#253C7D" }} />
                      {r.name}
                    </span>
                    {form.visible_to === r.name && <i className="ri-checkbox-circle-fill text-primary" />}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-border bg-muted p-2 rounded-xl space-y-1">
            <div className="flex gap-1.5">
              <input
                type="text"
                value={customAudience}
                onChange={(e) => setCustomAudience(e.target.value)}
                placeholder={$ui("Custom group...")}
                className="flex-1 px-2.5 py-1.5 bg-white border border-border rounded-lg text-xs font-semibold focus:outline-none focus:border-primary"
              />
              <button
                type="button"
                onClick={() => {
                  if (customAudience.trim()) {
                    setForm((prev) => ({ ...prev, visible_to: customAudience.trim() }));
                    setCustomAudience("");
                    setOpen(false);
                  }
                }}
                disabled={!customAudience.trim()}
                className="px-3 py-1.5 bg-primary text-primary-foreground text-xs font-bold rounded-lg disabled:opacity-50 cursor-pointer"
              >{$ui("Set")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
