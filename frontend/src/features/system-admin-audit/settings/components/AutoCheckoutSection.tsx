import { useState, useEffect } from "react";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { api } from "@/shared/lib/apiClient";
import { getSystemSettings, saveSystemSettings } from "@/shared/lib/systemSettingsClient";
import type { Branch } from "../types";

const PRESET_TIMES = ["17:00", "17:30", "18:00", "18:30", "19:00", "20:00"];

function formatDisplayTime(raw?: string | null): string {
    if (!raw) return "05:00 PM";
    const str = String(raw).trim();
    let timeStr = str;
    if (str.includes("T")) {
        timeStr = str.split("T")[1]?.slice(0, 5) || "17:00";
    } else if (str.includes(" ")) {
        timeStr = str.split(" ")[1]?.slice(0, 5) || "17:00";
    } else {
        timeStr = str.slice(0, 5);
    }
    if (!timeStr.includes(":")) return "05:00 PM";
    const [hStr = "17", mStr = "00"] = timeStr.split(":");
    const h = Number(hStr);
    const m = Number(mStr);
    if (isNaN(h) || isNaN(m)) return "05:00 PM";
    const hour12 = h % 12 || 12;
    const ampm = h < 12 ? "AM" : "PM";
    return `${String(hour12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${ampm}`;
}

interface BranchSetting {
    enabled: boolean;
    time: string;
}

export function AutoCheckoutSection() {
    const $ui = useAppUiText();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [triggering, setTriggering] = useState(false);
    const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

    const [globalTime, setGlobalTime] = useState("17:30");
    const [globalEnabled, setGlobalEnabled] = useState(true);
    const [branches, setBranches] = useState<Branch[]>([]);
    const [branchSettings, setBranchSettings] = useState<Record<string, BranchSetting>>({});

    useEffect(() => {
        let timer: NodeJS.Timeout;
        if (toast) {
            timer = setTimeout(() => setToast(null), 4000);
        }
        return () => clearTimeout(timer);
    }, [toast]);

    useEffect(() => {
        async function loadData() {
            try {
                setLoading(true);
                const [branchesRes, settingsRes] = await Promise.all([
                    api.get<Branch[]>("/reference/branches").catch(() => []),
                    getSystemSettings(),
                ]);

                const rawBranches = Array.isArray(branchesRes) ? branchesRes : [];
                setBranches(rawBranches);

                const settingsMap: Record<string, string> = {};
                if (settingsRes.data && Array.isArray(settingsRes.data)) {
                    settingsRes.data.forEach((r) => {
                        if (r.key && r.value != null) settingsMap[r.key] = String(r.value);
                    });
                }

                const gTime = settingsMap["auto_checkout_time"] || "17:30";
                const gEnabled = settingsMap["auto_checkout_enabled"] !== "false";
                setGlobalTime(gTime);
                setGlobalEnabled(gEnabled);

                const bMap: Record<string, BranchSetting> = {};
                for (const b of rawBranches) {
                    const isEnabled = settingsMap[`bu_auto_checkout_enabled_${b.id}`] !== undefined
                        ? settingsMap[`bu_auto_checkout_enabled_${b.id}`] !== "false"
                        : gEnabled;
                    const cutoff = settingsMap[`bu_auto_checkout_time_${b.id}`] || gTime;
                    bMap[b.id] = { enabled: isEnabled, time: cutoff };
                }
                setBranchSettings(bMap);
            } catch (err: any) {
                setToast({ type: "error", message: err?.message || "Failed to load auto-checkout settings" });
            } finally {
                setLoading(false);
            }
        }

        loadData();
    }, []);

    const handleGlobalToggle = () => {
        const nextEnabled = !globalEnabled;
        setGlobalEnabled(nextEnabled);
        setBranchSettings((prev) => {
            const updated: Record<string, BranchSetting> = {};
            for (const b of branches) {
                const current = prev[b.id];
                updated[b.id] = {
                    enabled: nextEnabled,
                    time: current ? current.time : globalTime,
                };
            }
            return updated;
        });
    };

    const handleGlobalTimeChange = (newTime: string) => {
        setGlobalTime(newTime);
        // Automatically sync all branch cutoff times to follow the default
        setBranchSettings((prev) => {
            const updated: Record<string, BranchSetting> = {};
            for (const b of branches) {
                const current = prev[b.id];
                updated[b.id] = {
                    enabled: current ? current.enabled : globalEnabled,
                    time: newTime,
                };
            }
            return updated;
        });
    };

    const handleBranchToggle = (branchId: string) => {
        setBranchSettings((prev) => {
            const current = prev[branchId] || { enabled: true, time: globalTime };
            return {
                ...prev,
                [branchId]: { ...current, enabled: !current.enabled },
            };
        });
    };

    const handleBranchTimeChange = (branchId: string, time: string) => {
        setBranchSettings((prev) => {
            const current = prev[branchId] || { enabled: true, time: globalTime };
            return {
                ...prev,
                [branchId]: { ...current, time },
            };
        });
    };

    const handleApplyGlobalToAll = () => {
        const updated: Record<string, BranchSetting> = {};
        for (const b of branches) {
            updated[b.id] = { enabled: globalEnabled, time: globalTime };
        }
        setBranchSettings(updated);
        setToast({ type: "success", message: "Applied global cutoff time to all branches." });
    };

    const handleSave = async () => {
        try {
            setSaving(true);
            const entries: { key: string; value: unknown; type?: string }[] = [
                { key: "auto_checkout_time", value: globalTime, type: "string" },
                { key: "auto_checkout_enabled", value: String(globalEnabled), type: "string" },
            ];

            for (const b of branches) {
                const bs = branchSettings[b.id] || { enabled: globalEnabled, time: globalTime };
                entries.push(
                    { key: `bu_auto_checkout_time_${b.id}`, value: bs.time, type: "string" },
                    { key: `bu_auto_checkout_enabled_${b.id}`, value: String(bs.enabled), type: "string" }
                );
            }

            const res = await saveSystemSettings(entries);
            if (res.error) {
                throw new Error(res.error.message);
            }

            setToast({ type: "success", message: "Auto check-out settings saved successfully!" });
        } catch (err: any) {
            setToast({ type: "error", message: err?.message || "Failed to save settings." });
        } finally {
            setSaving(false);
        }
    };

    const handleManualTrigger = async () => {
        try {
            setTriggering(true);
            const res = await api.post<{ checkedOutCount: number; processedRecords: number }>(
                "/attendance/auto-checkout/trigger"
            );
            const count = res?.checkedOutCount ?? 0;
            if (count > 0) {
                setToast({
                    type: "success",
                    message: `Auto check-out complete: ${count} employee record(s) checked out!`,
                });
            } else {
                setToast({
                    type: "success",
                    message: "Auto check-out ran: No open records currently eligible for checkout.",
                });
            }
        } catch (err: any) {
            setToast({
                type: "error",
                message: err?.message || "Failed to execute auto check-out trigger.",
            });
        } finally {
            setTriggering(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center py-24">
                <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    return (
        <div className="w-full space-y-6">
            {toast && (
                <div
                    className={`p-4 rounded-xl text-xs font-medium flex items-center justify-between shadow-sm transition-all ${
                        toast.type === "success"
                            ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800"
                            : "bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-800"
                    }`}
                >
                    <div className="flex items-center gap-2">
                        <i className={`text-base ${toast.type === "success" ? "ri-checkbox-circle-line" : "ri-error-warning-line"}`} />
                        <span>{toast.message}</span>
                    </div>
                    <button type="button" onClick={() => setToast(null)} className="text-muted-foreground hover:text-foreground">
                        <i className="ri-close-line text-sm" />
                    </button>
                </div>
            )}

            {/* Main Feature Status & Manual Trigger Header */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1.5">
                    <div className="flex items-center gap-2.5">
                        <h2 className="text-lg font-bold text-foreground">
                            {$ui("Automatic Check-Out Service")}
                        </h2>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            {$ui("Server Worker Active")}
                        </span>
                    </div>
                    <p className="text-xs text-muted-foreground max-w-2xl leading-relaxed">
                        {$ui(
                            "The backend server runs 24/7 to automatically clock out employees who left the office or closed their app without checking out. Shifts are closed at the configured cutoff time."
                        )}
                    </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                    <button
                        type="button"
                        onClick={handleManualTrigger}
                        disabled={triggering}
                        className="flex items-center gap-2 px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                    >
                        {triggering ? (
                            <div className="w-3.5 h-3.5 border-2 border-slate-600 border-t-transparent rounded-full animate-spin" />
                        ) : (
                            <i className="ri-play-circle-line text-sm" />
                        )}
                        <span>{$ui("Run Check-Out Now")}</span>
                    </button>

                    <button
                        type="button"
                        onClick={handleSave}
                        disabled={saving}
                        className="flex items-center gap-2 px-5 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                    >
                        {saving ? (
                            <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        ) : (
                            <i className="ri-save-line text-sm" />
                        )}
                        <span>{$ui("Save All Settings")}</span>
                    </button>
                </div>
            </div>

            {/* Global Default Configuration Card */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-5">
                <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div className="space-y-0.5">
                        <h3 className="text-sm font-semibold text-foreground">
                            {$ui("Default Company Cutoff Time")}
                        </h3>
                        <p className="text-xs text-muted-foreground">
                            {$ui("Applied across all branches unless specifically customized below.")}
                        </p>
                    </div>

                    <div className="flex items-center gap-3">
                        <span className="text-xs font-medium text-muted-foreground">
                            {globalEnabled ? $ui("Active") : $ui("Disabled")}
                        </span>
                        <button
                            type="button"
                            onClick={handleGlobalToggle}
                            role="switch"
                            aria-checked={globalEnabled}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                                globalEnabled ? "bg-primary" : "bg-slate-300 dark:bg-slate-700"
                            }`}
                        >
                            <span
                                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                                    globalEnabled ? "translate-x-5" : "translate-x-0"
                                }`}
                            />
                        </button>
                    </div>
                </div>

                {globalEnabled && (
                    <div className="space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-foreground">
                                    {$ui("Cutoff Time")}
                                </label>
                                <p className="text-[11px] text-muted-foreground">
                                    {$ui("Employees with open shifts are automatically clocked out at this time.")}
                                </p>
                            </div>

                            <div className="flex items-center gap-3">
                                <input
                                    type="time"
                                    value={globalTime}
                                    onChange={(e) => handleGlobalTimeChange(e.target.value)}
                                    className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-foreground font-mono text-xs font-semibold focus:ring-1 focus:ring-primary outline-hidden"
                                />
                            </div>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap pt-1">
                            <span className="text-xs text-muted-foreground">{$ui("Quick Presets:")}</span>
                            {(PRESET_TIMES.includes(globalTime) ? PRESET_TIMES : [...PRESET_TIMES, globalTime]).map((t) => (
                                <button
                                    key={t}
                                    type="button"
                                    onClick={() => handleGlobalTimeChange(t)}
                                    className={`px-3 py-1 rounded-lg text-xs font-mono font-medium transition-colors cursor-pointer ${
                                        globalTime === t
                                            ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                                            : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300"
                                    }`}
                                >
                                    {t}
                                </button>
                            ))}

                            <button
                                type="button"
                                onClick={handleApplyGlobalToAll}
                                className="ml-auto text-xs font-semibold text-primary hover:underline cursor-pointer"
                            >
                                {$ui("Apply to all branches")}
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Per-Branch Rules Table */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
                <div>
                    <h3 className="text-sm font-semibold text-foreground">
                        {$ui("Branch & Office Working Rules")}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                        {$ui("Customize cutoff times individually if branches have differing work schedules.")}
                    </p>
                </div>

                {branches.length === 0 ? (
                    <p className="text-xs text-muted-foreground py-4 text-center">
                        {$ui("No branches found in organization.")}
                    </p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead>
                                <tr className="border-b border-slate-100 dark:border-slate-800 text-muted-foreground uppercase tracking-wider text-[11px]">
                                    <th className="py-3 px-3">{$ui("Branch / Office")}</th>
                                    <th className="py-3 px-3">{$ui("Scheduled End")}</th>
                                    <th className="py-3 px-3">{$ui("Auto Check-Out")}</th>
                                    <th className="py-3 px-3">{$ui("Cutoff Time")}</th>
                                    <th className="py-3 px-3 text-right">{$ui("Quick Presets")}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {branches.map((b) => {
                                    const bs = branchSettings[b.id] || { enabled: globalEnabled, time: globalTime };
                                    return (
                                        <tr key={b.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                                            <td className="py-3.5 px-3 font-semibold text-foreground">
                                                <div className="flex items-center gap-2">
                                                    <i className="ri-building-line text-slate-400" />
                                                    <span>{b.name}</span>
                                                </div>
                                            </td>

                                            <td className="py-3.5 px-3 text-muted-foreground font-mono">
                                                {formatDisplayTime(b.work_end_time)}
                                            </td>

                                            <td className="py-3.5 px-3">
                                                <button
                                                    type="button"
                                                    onClick={() => handleBranchToggle(b.id)}
                                                    role="switch"
                                                    aria-checked={bs.enabled}
                                                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                                                        bs.enabled ? "bg-primary" : "bg-slate-300 dark:bg-slate-700"
                                                    }`}
                                                >
                                                    <span
                                                        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                                                            bs.enabled ? "translate-x-4" : "translate-x-0"
                                                        }`}
                                                    />
                                                </button>
                                            </td>

                                            <td className="py-3.5 px-3">
                                                <input
                                                    type="time"
                                                    disabled={!bs.enabled}
                                                    value={bs.time}
                                                    onChange={(e) => handleBranchTimeChange(b.id, e.target.value)}
                                                    className={`px-2.5 py-1 rounded-lg border text-xs font-mono font-semibold transition-colors outline-hidden ${
                                                        bs.enabled
                                                            ? "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-foreground focus:ring-1 focus:ring-primary"
                                                            : "bg-slate-100 dark:bg-slate-800 text-slate-400 border-transparent cursor-not-allowed"
                                                    }`}
                                                />
                                            </td>

                                            <td className="py-3.5 px-3 text-right">
                                                <div className="inline-flex items-center gap-1">
                                                    {(() => {
                                                        const cleanTime = (bs.time || "").slice(0, 5);
                                                        const isValid = /^\d{2}:\d{2}$/.test(cleanTime);
                                                        const endPreset = (isValid && cleanTime !== "17:00" && cleanTime !== "17:30") ? cleanTime : "18:00";
                                                        const branchPresets = ["17:00", "17:30", endPreset];

                                                        return branchPresets.map((pt, idx) => (
                                                            <button
                                                                key={`${pt}-${idx}`}
                                                                type="button"
                                                                disabled={!bs.enabled}
                                                                onClick={() => handleBranchTimeChange(b.id, pt)}
                                                                className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors cursor-pointer ${
                                                                    cleanTime === pt
                                                                        ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                                                                        : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-600 dark:text-slate-300 disabled:opacity-30 disabled:cursor-not-allowed"
                                                                }`}
                                                            >
                                                                {pt}
                                                            </button>
                                                        ));
                                                    })()}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}
