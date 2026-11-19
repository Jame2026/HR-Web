import { memo } from "react";
import { useUiText } from "@/hooks/useUiText";
import type { ITAsset } from "../../types";

export const AssetOverview = memo(function AssetOverview({ assets }: { assets: ITAsset[] }) {
  const $ui = useUiText();
  const metrics = [
    { label: "Total Assets", value: assets.length, icon: "ri-stack-line" },
    { label: "Assigned", value: assets.filter(asset => asset.employee_id).length, icon: "ri-user-line" },
    { label: "Available", value: assets.filter(asset => !asset.employee_id && asset.status === "inventory").length, icon: "ri-archive-line" },
    { label: "Under Repair", value: assets.filter(asset => asset.status === "maintenance").length, icon: "ri-tools-line" },
  ];
  return (
    <dl className="asset-overview">
      {metrics.map(({ label, value, icon }) => (
        <div key={label} className="asset-overview-item">
          <dt><span>{$ui(label)}</span><i className={icon} aria-hidden="true" /></dt>
          <dd>{value.toLocaleString()}</dd>
        </div>
      ))}
    </dl>
  );
});
