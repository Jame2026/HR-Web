import { useEffect, useState } from "react";
import { api } from "@/shared/lib/apiClient";
import type { Report } from "./report";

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

/** Fetch once per month selection. Branch changes filter the authorized columns locally. */
export function useTurnoverReport() {
    const current = currentMonth();
    const [month, setMonth] = useState(current);
    const [branch, setBranch] = useState("");
    const [report, setReport] = useState<Report>();
    const [error, setError] = useState("");
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let active = true;
        setError("");
        setReport(undefined);

        async function load() {
            try {
                const data = await api.get<Report>("/hr/turnover-rate?month=" + month);
                if (!active) return;
                setReport(data);
                // Historical or unassigned columns can disappear between months.
                setBranch((id) => (data.columns.some((column) => column.id === id) ? id : ""));
            } catch (error) {
                if (active) setError(error instanceof Error ? error.message : "Unable to load report");
            }
        }

        void load();
        // Ignore late responses without cancelling a GET shared by the API client.
        return () => {
            active = false;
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
