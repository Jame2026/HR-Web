import { assetStatusConfig } from "../assetStatuses";
import type { ITAsset } from "../types";
import { personName } from "../itUtils";
import { formatExportDate } from "../assetDates";

const getXLSX = async () => {
    return await import("xlsx");
};

/** Latest assign / return date per asset id, as the Register table shows them. */
export type AssetLifecycleDates = { assigned: Map<string, string>; returned: Map<string, string> };

export async function exportITAssetsXLSX(assets: ITAsset[], lifecycle?: AssetLifecycleDates): Promise<boolean> {
    const data =
        assets.length > 0
            ? assets.map((a) => {
                  const empName = a.employees ? personName(a.employees) : "Unassigned";
                  const dept = a.employees?.department || "—";

                  return {
                      "Asset ID": a.id,
                      "Asset Model": a.branch_model?.trim() || a.name,
                      "Asset Tag": a.asset_tag,
                      Type: (a.type || "Other").toUpperCase(),
                      Category: a.category || "",
                      Quantity: 1,
                      "Warranty Year": a.warranty_years ?? "",
                      "Warranty From": formatExportDate(a.warranty_from),
                      "Warranty To": formatExportDate(a.warranty_to),
                      "Purchase Date": formatExportDate(a.purchase_date),
                      Description: a.description || "",
                      Brand: a.brand || "",
                      Specs: a.specs || "",
                      Condition: a.condition || "",
                      Price: a.price ?? 0,
                      Currency: a.price_currency || "USD",
                      Site: a.site || "",
                      "Serial Number": a.serial_number || "—",
                      Branch: a.branches?.name || "General",
                      "Assigned Employee": empName,
                      Department: dept,
                      "Assigned Date": formatExportDate(lifecycle?.assigned.get(a.id)),
                      "Return Date": formatExportDate(lifecycle?.returned.get(a.id)),
                      Status: assetStatusConfig(a).label,
                      "Registered At": formatExportDate(a.created_at) || "—",
                  };
              })
            : [
                  {
                      "Asset ID": "—",
                      "Asset Model": "No IT assets found",
                      "Asset Tag": "—",
                      Type: "—",
                      "Serial Number": "—",
                      Branch: "—",
                      "Assigned Employee": "—",
                      Department: "—",
                      Status: "—",
                      "Registered At": "—",
                  },
              ];

    const XLSX = await getXLSX();
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "ITAssets");
    XLSX.writeFile(wb, `it_assets_${new Date().toISOString().slice(0, 10)}.xlsx`);
    return true;
}
