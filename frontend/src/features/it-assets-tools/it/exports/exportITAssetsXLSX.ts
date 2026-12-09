import { assetStatusConfig } from "../assetStatuses";
import type { ITAsset } from "../types";
import { personName } from "../itUtils";

const getXLSX = async () => {
    return await import("xlsx");
};

export async function exportITAssetsXLSX(assets: ITAsset[]): Promise<boolean> {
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
                      "Warranty From": a.warranty_from?.slice(0, 10) || "",
                      "Warranty To": a.warranty_to?.slice(0, 10) || "",
                      "Purchase Date": a.purchase_date?.slice(0, 10) || "",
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
                      Status: assetStatusConfig(a).label,
                      "Registered At": a.created_at ? new Date(a.created_at).toLocaleDateString() : "—",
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
