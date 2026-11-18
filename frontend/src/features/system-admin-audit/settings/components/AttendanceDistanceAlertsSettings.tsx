import { useEffect, useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { api } from "@/shared/lib/apiClient";
import { getSystemSettings, saveSystemSettings } from "@/shared/lib/systemSettingsClient";
import { effectiveAlertDistances, emptyAlertDistances, readAlertDistances, serializeAlertDistances, validateAlertDistances, type AlertDistanceInput } from "../autoCheckoutDistances";
import { AutoCheckoutDistanceFields } from "./AutoCheckoutDistanceFields";

interface DistanceBranch { id: string; name: string; geofence_radius_m?: number | null }
interface DistanceSite extends DistanceBranch { branch_id: string }

export function AttendanceDistanceAlertsSettings() {
  const $ui = useUiText();
  const [branches, setBranches] = useState<DistanceBranch[]>([]);
  const [sites, setSites] = useState<DistanceSite[]>([]);
  const [company, setCompany] = useState<AlertDistanceInput>(emptyAlertDistances);
  const [overrides, setOverrides] = useState<Record<string, AlertDistanceInput>>({});
  const [siteOverrides, setSiteOverrides] = useState<Record<string, AlertDistanceInput>>({});
  const [enabled, setEnabled] = useState<Record<string, boolean | null>>({});
  const [initial, setInitial] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [rows, siteRows, result] = await Promise.all([api.get<DistanceBranch[]>("/reference/branches"), api.get<DistanceSite[]>("/reference/work-locations"), getSystemSettings()]);
        if (cancelled) return;
        if (result.error) throw new Error(result.error.message);
        const settings = new Map((result.data || []).map((row) => [row.key, row.value]));
        const nextCompany = readAlertDistances(settings.get("auto_checkout_alert_distances"));
        const nextOverrides = Object.fromEntries(rows.map((branch) => [branch.id, readAlertDistances(settings.get(`bu_auto_checkout_alert_distances_${branch.id}`))]));
        const nextSiteOverrides = Object.fromEntries(siteRows.map((site) => [site.id, readAlertDistances(settings.get(`site_auto_checkout_alert_distances_${site.id}`))]));
        const readEnabled = (key: string) => settings.get(key) == null ? null : settings.get(key) !== "false";
        const nextEnabled: Record<string, boolean | null> = { auto_checkout_enabled: readEnabled("auto_checkout_enabled") ?? true,
          ...Object.fromEntries(rows.map((branch) => [`bu_auto_checkout_enabled_${branch.id}`, readEnabled(`bu_auto_checkout_enabled_${branch.id}`)])),
          ...Object.fromEntries(siteRows.map((site) => [`site_auto_checkout_enabled_${site.id}`, readEnabled(`site_auto_checkout_enabled_${site.id}`)])),
        };
        setBranches(rows); setCompany(nextCompany); setOverrides(nextOverrides);
        setSites(siteRows); setSiteOverrides(nextSiteOverrides);
        setEnabled(nextEnabled);
        setInitial(JSON.stringify({ company: nextCompany, overrides: nextOverrides, siteOverrides: nextSiteOverrides, enabled: nextEnabled }));
      } catch (error) { if (!cancelled) setLoadError(error instanceof Error ? error.message : "Failed to load alert distances"); }
      finally { if (!cancelled) setLoading(false); }
    };
    void load();
    return () => { cancelled = true; };
  }, []);

  const companyEnabled = enabled.auto_checkout_enabled ?? true;
  const snapshot = JSON.stringify({ company, overrides, siteOverrides, enabled });
  const enabledSwitch = (key: string, label: string, inherited: boolean) => {
    const value = enabled[key] ?? inherited;
    return (
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          role="switch"
          id={`switch-${key}`}
          aria-label={`${label}: ${$ui("Auto checkout")}`}
          aria-checked={value}
          disabled={saving}
          onClick={() => setEnabled((current) => ({ ...current, [key]: !value }))}
          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none disabled:opacity-50 ${
            value ? "bg-primary" : "bg-gray-300 dark:bg-slate-700"
          }`}
        >
          <span
            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
              value ? "translate-x-5" : "translate-x-0"
            }`}
          />
        </button>
        <span className={`text-xs font-medium select-none ${value ? "text-foreground" : "text-muted-foreground"}`}>
          {$ui(value ? "Enabled" : "Disabled")}
        </span>
      </div>
    );
  };
  const save = async () => {
    setMessage(null);
    try {
      const companyError = validateAlertDistances(company);
      if (companyError) throw new Error($ui(companyError));
      for (const branch of branches) {
        const value = overrides[branch.id] || emptyAlertDistances();
        const radius = branch.geofence_radius_m ?? 100;
        const active = enabled[`bu_auto_checkout_enabled_${branch.id}`] ?? companyEnabled;
        const error = validateAlertDistances(value) || (active ? validateAlertDistances(effectiveAlertDistances(value, company, radius), radius) : null);
        if (error) throw new Error(`${branch.name}: ${$ui(error)}`);
      }
      for (const site of sites) {
        const value = siteOverrides[site.id] || emptyAlertDistances();
        const radius = site.geofence_radius_m ?? 100;
        const inherited = effectiveAlertDistances(overrides[site.branch_id] || emptyAlertDistances(), company, radius);
        const active = enabled[`site_auto_checkout_enabled_${site.id}`] ?? enabled[`bu_auto_checkout_enabled_${site.branch_id}`] ?? companyEnabled;
        const error = validateAlertDistances(value) || (active ? validateAlertDistances(effectiveAlertDistances(value, inherited, radius), radius) : null);
        if (error) throw new Error(`${site.name}: ${$ui(error)}`);
      }
      setSaving(true);
      const before = JSON.parse(initial) as { company: AlertDistanceInput; overrides: Record<string, AlertDistanceInput>; siteOverrides: Record<string, AlertDistanceInput>; enabled: Record<string, boolean | null> };
      const entries = [{ key: "auto_checkout_alert_distances", value: serializeAlertDistances(company), previous: serializeAlertDistances(before.company) },
        ...branches.map((branch) => ({ key: `bu_auto_checkout_alert_distances_${branch.id}`, value: serializeAlertDistances(overrides[branch.id] || emptyAlertDistances()), previous: serializeAlertDistances(before.overrides[branch.id] || emptyAlertDistances()) })),
        ...sites.map((site) => ({ key: `site_auto_checkout_alert_distances_${site.id}`, value: serializeAlertDistances(siteOverrides[site.id] || emptyAlertDistances()), previous: serializeAlertDistances(before.siteOverrides[site.id] || emptyAlertDistances()) })),
        ...Object.entries(enabled).map(([key, value]) => ({ key, value: value == null ? null : String(value), previous: before.enabled[key] == null ? null : String(before.enabled[key]) }))]
        .filter((entry) => entry.value !== entry.previous).map(({ key, value }) => ({ key, value, type: key.includes("alert_distances") ? "json" : "boolean" }));
      if (entries.length) {
        const result = await saveSystemSettings(entries);
        if (result.error) throw new Error(result.error.message);
      }
      setInitial(snapshot);
      setMessage({ error: false, text: "Distance alert settings saved." });
    } catch (error) { setMessage({ error: true, text: error instanceof Error ? error.message : "Could not save alert distances" }); }
    finally { setSaving(false); }
  };

  return (
    <section aria-labelledby="attendance-distance-title" className="space-y-5 rounded-2xl border border-border bg-white p-6 dark:bg-slate-900">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 id="attendance-distance-title" className="text-sm font-bold text-foreground">{$ui("Attendance Distance Alerts")}</h3>
          <p className="mt-1 text-xs text-muted-foreground">{$ui("After each employee's shift ends, send distance warnings before automatic checkout outside the office radius.")}</p>
        </div>
        <button type="button" onClick={save} disabled={loading || Boolean(loadError) || saving || snapshot === initial}
          className="shrink-0 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50">
          {$ui(saving ? "Saving..." : "Save attendance settings")}
        </button>
      </div>
      {loading ? <p role="status" className="text-xs text-muted-foreground">{$ui("Loading...")}</p> : loadError ? <p role="alert" className="text-xs text-red-600">{loadError}</p> : (
        <>
          <div className="flex flex-col gap-3 rounded-xl border border-border p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <label htmlFor="auto-checkout-company-enabled" className="text-xs font-semibold text-foreground">{$ui("Enable automatic checkout by default")}</label>
              <p className="text-[11px] text-muted-foreground">{$ui("Branch and site overrides take priority. Checkout timing follows the employee's daily shift, with office working hours as the fallback.")}</p>
            </div>
            <button
              type="button"
              role="switch"
              id="auto-checkout-company-enabled"
              aria-label={$ui("Enable automatic checkout by default")}
              aria-checked={companyEnabled}
              disabled={saving}
              onClick={() => setEnabled((current) => ({ ...current, auto_checkout_enabled: !companyEnabled }))}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none disabled:opacity-50 ${
                companyEnabled ? "bg-primary" : "bg-gray-300 dark:bg-slate-700"
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                  companyEnabled ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>
          <div className="flex flex-col gap-4 rounded-xl border border-border bg-muted/30 p-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-xl space-y-1">
              <p className="text-xs font-semibold text-foreground">{$ui("Company defaults")}</p>
              <p className="text-[11px] text-muted-foreground">{$ui("Leave both fields empty to use 50% and 80% of each office radius. For a 100m office, alerts occur at 50m and 80m.")}</p>
            </div>
            <AutoCheckoutDistanceFields value={company} onChange={setCompany} defaults={{ first: "50", second: "80" }} label={$ui("Company distances")} disabled={saving} />
          </div>
          {branches.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted text-[11px] text-muted-foreground">
                  <tr><th className="p-3 font-semibold">{$ui("Branch / Office")}</th><th className="p-3 font-semibold">{$ui("Auto checkout")}</th><th className="p-3 font-semibold">{$ui("Office Radius")}</th><th className="p-3 font-semibold">{$ui("Alert Distances")}</th></tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {branches.map((branch) => (
                    <tr key={branch.id}>
                      <td className="p-3 font-semibold text-foreground">{branch.name}</td>
                      <td className="p-3">{enabledSwitch(`bu_auto_checkout_enabled_${branch.id}`, branch.name, companyEnabled)}</td>
                      <td className="whitespace-nowrap p-3 font-mono text-muted-foreground">{branch.geofence_radius_m ?? 100}{$ui("m")}</td>
                      <td className="p-3">
                        <AutoCheckoutDistanceFields value={overrides[branch.id] || emptyAlertDistances()}
                          onChange={(value) => setOverrides((current) => ({ ...current, [branch.id]: value }))}
                          defaults={effectiveAlertDistances(emptyAlertDistances(), company, branch.geofence_radius_m ?? 100)} label={branch.name} disabled={saving} />
                        <p className="mt-1 text-[10px] text-muted-foreground">{$ui("Empty fields inherit company defaults.")}</p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {sites.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-xs font-semibold text-foreground">{$ui("Site overrides")}</h4>
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full text-left text-xs">
                  <thead className="bg-muted text-[11px] text-muted-foreground">
                    <tr><th className="p-3 font-semibold">{$ui("Site")}</th><th className="p-3 font-semibold">{$ui("Auto checkout")}</th><th className="p-3 font-semibold">{$ui("Office Radius")}</th><th className="p-3 font-semibold">{$ui("Alert Distances")}</th></tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {sites.map((site) => (
                      <tr key={site.id}>
                        <td className="p-3 font-semibold text-foreground">{site.name}<span className="mt-1 block text-[10px] font-normal text-muted-foreground">{branches.find((branch) => branch.id === site.branch_id)?.name}</span></td>
                        <td className="p-3">{enabledSwitch(`site_auto_checkout_enabled_${site.id}`, `${$ui("Site")}: ${site.name}`, enabled[`bu_auto_checkout_enabled_${site.branch_id}`] ?? companyEnabled)}</td>
                        <td className="whitespace-nowrap p-3 font-mono text-muted-foreground">{site.geofence_radius_m ?? 100}{$ui("m")}</td>
                        <td className="p-3">
                          <AutoCheckoutDistanceFields value={siteOverrides[site.id] || emptyAlertDistances()}
                            onChange={(value) => setSiteOverrides((current) => ({ ...current, [site.id]: value }))}
                            defaults={effectiveAlertDistances(overrides[site.branch_id] || emptyAlertDistances(), company, site.geofence_radius_m ?? 100)}
                            label={`${$ui("Site")}: ${site.name}`} disabled={saving} />
                          <p className="mt-1 text-[10px] text-muted-foreground">{$ui("Empty fields inherit branch or company defaults.")}</p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <p className="text-[11px] text-muted-foreground">{$ui("The office radius is managed in branch or site settings. Site overrides take priority over these alert distances.")}</p>
          {message && <p role={message.error ? "alert" : "status"} className={`text-xs ${message.error ? "text-red-600" : "text-emerald-700 dark:text-emerald-400"}`}>{$ui(message.text)}</p>}
        </>
      )}
    </section>
  );
}
