import { useEffect, useRef, useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { api } from "@/shared/lib/apiClient";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover";
import type { Employee } from "../../types";

const endpoint = "/attendance/time-requests/hr-reviewers";

export function TimeRequestHrReviewerSetting({ employees }: { employees: Employee[] }) {
  const $ui = useUiText();
  const [ids, setIds] = useState<string[] | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const inFlight = useRef(false);
  const options = employees.map(employee => ({
    label: employee.display_name || `${employee.first_name ?? ""} ${employee.last_name ?? ""}`.trim() || employee.employee_code || employee.id,
    value: employee.id,
    badge: employee.employee_code ?? undefined,
  }));
  const labels = new Map(options.map(option => [option.value, option.label]));
  const query = search.trim().toLowerCase();
  const filteredOptions = options.filter(option => `${option.label} ${option.badge ?? ""}`.toLowerCase().includes(query));

  useEffect(() => {
    let active = true;
    void api.get<string>(endpoint).then(value => {
      const reviewers: string[] = JSON.parse(value);
      if (active) setIds(reviewers);
    }).catch(() => { if (active) setError("Could not load HR reviewers."); });
    return () => { active = false; };
  }, []);

  const save = async (next: string[]) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    setError("");
    try {
      await api.put(endpoint, { ids: next });
      setIds(next);
    } catch {
      setError("Could not save HR reviewers.");
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center">
      <div>
        <h3 className="font-bold text-foreground">{$ui("HR Reviewer (CC)")}</h3>
        <p className="text-muted-foreground">{$ui("Officers receiving Time Request CC notifications")}</p>
        {error && <p role="alert" className="mt-1 text-destructive">{$ui(error)}</p>}
      </div>
      <fieldset className="min-w-0 w-full sm:w-80" aria-label={$ui("HR Reviewer (CC)")} aria-busy={saving || ids === null && !error}>
        {ids && (
          <Popover onOpenChange={open => { if (!open) setSearch(""); }}>
            <PopoverTrigger asChild>
              <Button type="button" variant="outline" aria-label={$ui("Select HR reviewers")} className="h-auto min-h-9 w-full justify-between px-3 py-1.5 text-xs">
                <span className="flex min-w-0 flex-wrap gap-1">
                  {ids.length ? ids.map(id => (
                    <span key={id} className="rounded border border-primary/20 bg-primary/5 px-1.5 py-0.5 text-primary">
                      {labels.get(id) ?? $ui("Unavailable employee")}
                    </span>
                  )) : $ui("Select HR reviewers")}
                </span>
                <i className="ri-arrow-down-s-line shrink-0 text-muted-foreground" aria-hidden="true" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-[var(--radix-popover-trigger-width)] space-y-2 p-2">
              <Input type="search" aria-label={$ui("Search employees")} placeholder={$ui("Search employees")} value={search} onChange={event => setSearch(event.target.value)} />
              <div className="max-h-52 overflow-y-auto">
                {filteredOptions.map(option => (
                  <label key={option.value} className="flex items-center gap-2 rounded px-2 py-1.5 text-xs hover:bg-accent">
                    <input type="checkbox" checked={ids.includes(option.value)} disabled={saving} onChange={event => void save(event.target.checked ? [...ids, option.value] : ids.filter(id => id !== option.value))} />
                    <span>{option.label}</span>
                    {option.badge && <span className="text-muted-foreground">{option.badge}</span>}
                  </label>
                ))}
                {ids.filter(id => !labels.has(id)).map(id => (
                  <label key={id} className="flex items-center gap-2 rounded px-2 py-1.5 text-xs hover:bg-accent">
                    <input type="checkbox" checked disabled={saving} onChange={() => void save(ids.filter(selected => selected !== id))} />
                    {$ui("Unavailable employee")}
                  </label>
                ))}
                {!filteredOptions.length && <p className="px-2 py-1 text-xs text-muted-foreground">{$ui("No employees found")}</p>}
              </div>
            </PopoverContent>
          </Popover>
        )}
        {!ids && !error && <p role="status" className="text-muted-foreground">{$ui("Loading...")}</p>}
      </fieldset>
    </div>
  );
}
