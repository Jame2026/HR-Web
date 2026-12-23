import { useMemo, useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { Button } from "@/shared/components/ui/button";
import { Calculations } from "./Calculations";
import { ReportFilters } from "./ReportFilters";
import { EmployeeDetails } from "./EmployeeDetails";
import { ReportTable } from "./ReportTable";
import { exportExcel, printReport } from "./exports";
import { buildReport, getDetails, type DetailSelection } from "./report";
import { useCompany } from "./useCompany";
import { useTurnoverReport } from "./useTurnoverReport";

export default function TurnoverRatePage() {
    const t = useUiText();
    const { current, month, branch, setMonth, setBranch, report, error, retry } = useTurnoverReport();
    const company = useCompany();
    const [selection, setSelection] = useState<DetailSelection>();
    const [exportError, setExportError] = useState("");

    // Opening a dialog should not rebuild the combined employee lists.
    const view = useMemo(() => report && buildReport(report, branch, t), [report, branch, t]);

    const details = view && selection ? getDetails(view, selection) : undefined;

    // Export failures leave the loaded table available and do not require another API call.
    async function handleExport(format: "excel" | "print") {
        if (!view) return;
        setExportError("");
        try {
            if (format === "excel") await exportExcel(view, company, t);
            else if (!printReport(view, company, t)) setExportError(t("Allow pop-ups to print"));
        } catch (error) {
            setExportError(error instanceof Error ? error.message : t("Export failed"));
        }
    }

    return (
        <section className="min-w-0 space-y-5 p-3 sm:p-4 lg:p-5">
            <header className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("Turnover Rate")}</h1>
                <div className="flex flex-wrap gap-2">
                    <Button variant="outline" disabled={!view} onClick={() => handleExport("print")}>
                        <i className="ri-printer-line" />
                        {t("Print / PDF")}
                    </Button>
                    <Button disabled={!view} onClick={() => handleExport("excel")}>
                        <i className="ri-file-excel-2-line" />
                        {t("Export Excel")}
                    </Button>
                </div>
            </header>
            <div className="overflow-hidden rounded-xl border bg-card">
                <div className="flex flex-wrap items-center gap-3 p-4">
                    <ReportFilters
                        month={month}
                        current={current}
                        branch={branch}
                        branches={report?.columns ?? []}
                        onMonth={setMonth}
                        onBranch={setBranch}
                    />
                    {view && (
                        <span className="ml-auto py-2 text-sm tabular-nums text-muted-foreground">
                            {view.period}
                        </span>
                    )}
                </div>
                {error && (
                    <div role="alert" className="flex items-center gap-3 px-4 pb-4 text-destructive">
                        {error}
                        <Button variant="outline" onClick={retry}>
                            {t("Retry")}
                        </Button>
                    </div>
                )}
                {exportError && (
                    <p role="alert" className="px-4 pb-4 text-destructive">
                        {exportError}
                    </p>
                )}
                {!error && !report && (
                    <p className="p-4" role="status">
                        {t("Loading...")}
                    </p>
                )}
                {report && !view && <p className="p-4">{t("No data available")}</p>}
                {view && <ReportTable view={view} onDetails={setSelection} />}
            </div>
            {view && <Calculations view={view} onDetails={setSelection} />}
            {view && details && (
                <EmployeeDetails details={details} period={view.period} onClose={() => setSelection(undefined)} />
            )}
        </section>
    );
}
