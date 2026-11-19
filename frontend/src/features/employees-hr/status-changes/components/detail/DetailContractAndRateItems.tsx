import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";

interface DetailContractAndRateItemsProps {
  contractType: string;
  contractPeriod: string;
  rateItems: any[];
  documentUrl?: string | null;
  documentName?: string | null;
}

export const DetailContractAndRateItems: React.FC<DetailContractAndRateItemsProps> = ({
  contractType,
  contractPeriod,
  rateItems,
  documentUrl,
  documentName,
}) => {
  const $ui = useAppUiText();
  return (
    <>
      {/* SECTION 3: CONTRACT INFO */}
      <div>
        <h2 className="text-xs font-bold text-primary uppercase tracking-wider mb-4">{$ui("CONTRACT INFO")}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-y-3 text-xs">
          <div className="text-foreground font-normal">{$ui("Contract Type")}</div>
          <div className="font-normal text-foreground">{contractType}</div>
          <div className="text-foreground font-normal">{$ui("Contract Date")}</div>
          <div className="font-normal text-foreground">{contractPeriod}</div>
        </div>
      </div>

      {/* SECTION 4: RATE ITEM INFO */}
      <div>
        <h2 className="text-xs font-bold text-primary uppercase tracking-wider mb-3">{$ui("RATE ITEM INFO")}</h2>
        <div className="w-full overflow-x-auto border border-border">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-white border-b border-border text-foreground font-semibold">
              <tr>
                <th className="py-2.5 px-3 w-14 text-center font-medium">{$ui("No.")}</th>
                <th className="py-2.5 px-3 min-w-[200px] font-semibold">{$ui("Rate Item Name")}</th>
                <th className="py-2.5 px-3 min-w-[120px] font-semibold">{$ui("Amount")}</th>
                <th className="py-2.5 px-3 font-semibold">{$ui("Remark")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rateItems.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 px-3 text-center text-xs text-muted-foreground">
                    {$ui("No rate items recorded")}
                  </td>
                </tr>
              ) : (
                rateItems.map((item: any, idx: number) => (
                  <tr key={item.name || idx} className="hover:bg-accent text-xs text-foreground">
                    <td className="py-2 px-3 text-center text-muted-foreground font-medium">{idx + 1}</td>
                    <td className="py-2 px-3 font-normal text-foreground">{item.name}</td>
                    <td className="py-2 px-3 font-normal text-foreground">
                      {typeof item.amount === "number" ? item.amount.toFixed(2) : item.amount || "0.00"}
                    </td>
                    <td className="py-2 px-3 text-muted-foreground font-normal">{item.remark || ""}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION 5: ATTACHMENT INFO */}
      <div>
        <h2 className="text-xs font-bold text-primary uppercase tracking-wider mb-3">{$ui("ATTACHMENT INFO")}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-4 items-center text-xs">
          <div className="text-foreground font-normal">{$ui("Attachment")}</div>
          <div>
            {documentUrl ? (
              <a
                href={documentUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded border border-input bg-muted text-foreground hover:text-sky-600 transition-colors shadow-2xs"
              >
                <i className="ri-attachment-2 text-sm text-primary" />
                <span className="font-medium">{documentName || $ui("Download Supporting Document")}</span>
              </a>
            ) : (
              <div className="border border-dashed border-input rounded p-4 text-center text-xs text-muted-foreground bg-white">
                <span>{$ui("☁ Drop file here or")}{" "}<strong className="text-sky-600 font-medium cursor-pointer">{$ui("Browse")}</strong></span>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
};
