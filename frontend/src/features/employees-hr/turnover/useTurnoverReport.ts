import { useEffect, useState } from "react";
import { api } from "@/shared/lib/apiClient";
import type { Report } from "./report";

const REFRESH_MS = 60_000;

// Match the API's business timezone, even when HR opens the report abroad.
function currentMonth() {
    const today = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Phnom_Penh",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date());
    return today.slice(0, 7);
}

/** Revalidate the selected month while visible, including corrections to past months. */
export function useTurnoverReport() {
    const current = currentMonth();
    const [month, setMonth] = useState(current);
    const [branch, setBranch] = useState("");
    const [report, setReport] = useState<Report>();
    const [error, setError] = useState("");
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let active = true;
        let loading = false;
        setError("");
        setReport(undefined);

        async function load() {
            // Visibility and focus events can fire together when switching tabs.
            if (loading || document.hidden) return;
            loading = true;
            try {
                const data = await api.get<Report>("/hr/turnover-rate?month=" + month, { cache: "no-store" });
                if (!active) return;
                setError("");
                setReport(data);
                // Historical or unassigned columns can disappear between months.
                setBranch((id) => (data.columns.some((column) => column.id === id) ? id : ""));
            } catch (error) {
                if (!active) return;
                // A failed authorization check must not leave old employee data visible.
                setReport(undefined);
                setError(error instanceof Error ? error.message : "Unable to load report");
            } finally {
                loading = false;
            }
        }

        void load();
        const timer = window.setInterval(load, REFRESH_MS);
        window.addEventListener("focus", load);
        document.addEventListener("visibilitychange", load);
        // Ignore late responses without cancelling a GET shared by the API client.
        return () => {
            active = false;
            window.clearInterval(timer);
            window.removeEventListener("focus", load);
            document.removeEventListener("visibilitychange", load);
        };
    }, [month, attempt]);

    return {
        current,
        month,
        branch,
        setMonth,
        setBranch,
        error,
        retry: () => setAttempt((n) => n + 1),
        report: report?.month === month ? report : undefined,
    };
}
