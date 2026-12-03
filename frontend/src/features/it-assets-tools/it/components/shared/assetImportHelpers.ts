export type SheetRow = Record<string, unknown>;
export type NamedRecord = { id: string; name: string };

/** Presentational helpers for the asset import settings — kept out of the
 *  component file so AssetSettingsImport.tsx only exports its component
 *  (react-refresh/only-export-components). */

export function readAssetImportText(row: SheetRow, key: string) {
    const value = row[key];
    return typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
}

export function readAssetImportStatus(row: SheetRow): "Active" | "Inactive" {
    const status = readAssetImportText(row, "Status").toLowerCase();
    if (status && status !== "active" && status !== "inactive") throw new Error("Status must be Active or Inactive.");
    return status === "inactive" ? "Inactive" : "Active";
}

export function mapNamedAssetSetting(row: SheetRow) {
    return {
        id: crypto.randomUUID(),
        name: readAssetImportText(row, "Name"),
        remark: readAssetImportText(row, "Remark"),
        status: readAssetImportStatus(row),
    };
}
