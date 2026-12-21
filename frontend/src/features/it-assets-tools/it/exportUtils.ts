import { exportTablePdf } from "@/shared/lib/exportTablePdf";

export { exportITAssetsPDF, exportITAssetsXLSX, exportITTicketsPDF, exportITTicketsXLSX } from "./exports";

export { exportITAssetsXLSX as exportAssetsToExcel } from "./exports/exportITAssetsXLSX";

export const exportToJSON = (data: unknown, filename = "export") => {
    const jsonStr = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${filename}_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
};

export type AssetExportFormat = "pdf" | "excel" | "json";
export type AssetExportRow = Record<string, string | number | boolean | null | undefined>;

export async function exportAssetRows(rows: AssetExportRow[], filename: string, format: AssetExportFormat) {
    if (!rows.length) return;
    if (format === "pdf") {
        const headers = Object.keys(rows[0] || {});
        exportTablePdf({
            title: filename.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase()),
            headers,
            rows: rows.map((row) => headers.map((h) => row[h])),
            orientation: "landscape",
        });
        return;
    }
    if (format === "json") {
        exportToJSON(rows, filename);
        return;
    }
    const XLSX = await import("xlsx");
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows), "Assets");
    XLSX.writeFile(workbook, `${filename}_${new Date().toISOString().slice(0, 10)}.xlsx`);
}
