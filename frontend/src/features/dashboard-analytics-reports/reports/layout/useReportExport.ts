import { useState } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { exportReport, type ExportKind } from "./exportReport";
import type { ReportColumn } from "./ReportLayout";
import { businessToday } from "./reportPeriod";

interface Exported<Row> {
  rows: Row[];
  export: { company: string; printedBy: string };
}

/** Fetches ALL filtered rows with the page's own query, then prints or writes them. */
export function useReportExport<Row>(options: {
  url: string; slug: string; title: string; columns: readonly ReportColumn<Row>[]; filters: () => string[];
}) {
  const $ui = useAppUiText();
  const [exporting, setExporting] = useState<ExportKind | null>(null);

  async function onExport(kind: ExportKind) {
    setExporting(kind);
    try {
      const data = await api.get<Exported<Row>>(`${options.url}&export=${kind}`);
      const today = businessToday();
      exportReport(kind, {
        fileName: `${options.slug}-${today}`,
        title: $ui(options.title),
        company: data.export.company,
        printedBy: data.export.printedBy,
        printedOn: today,
        filters: options.filters(),
        labels: options.columns.map((column) => $ui(column.label)),
        rows: data.rows.map((row) => options.columns.map((column) => column.value(row))),
      });
    } catch {
      toast($ui("Error"), $ui("The export failed. Try again."), "error");
    } finally {
      setExporting(null);
    }
  }
  return { exporting, onExport };
}
