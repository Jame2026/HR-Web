import { CloudArrowUpIcon } from "@heroicons/react/24/outline";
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
    <div className="space-y-6">
      {/* SECTION 3: CONTRACT INFO */}
      <div className="bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-border p-6 shadow-xs">
        <h2 className="text-sm font-bold text-[#0284c7] uppercase tracking-wider mb-5">{$ui("CONTRACT INFO")}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-y-3 text-xs">
          <div className="text-foreground font-normal">{$ui("Contract Type")}</div>
          <div className="font-normal text-foreground">{contractType}</div>
          <div className="text-foreground font-normal">{$ui("Contract Date")}</div>
          <div className="font-normal text-foreground">{contractPeriod}</div>
        </div>
      </div>

      {/* SECTION 4: RATE ITEM INFO */}
      <div className="bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-border p-6 shadow-xs">
        <h2 className="text-sm font-bold text-[#0284c7] uppercase tracking-wider mb-5">{$ui("RATE ITEM INFO")}</h2>
        {/* Same table format as the Change Status form's Rate Item section. */}
        <div className="w-full overflow-x-auto overflow-hidden rounded-md border border-border bg-white">
          <table data-ui="rate-item-table" className="w-full text-left text-xs">
            <thead className="bg-muted border-b border-border text-foreground font-bold text-xs">
              <tr>
                <th className="py-2.5 px-4 w-14 text-center font-bold text-foreground">{$ui("No.")}</th>
                <th className="py-2.5 px-4 w-52 font-bold text-foreground">{$ui("Rate Item Name")}</th>
                <th className="py-2.5 px-4 w-36 font-bold text-foreground">{$ui("Amount")}</th>
                <th className="py-2.5 px-4 font-bold text-foreground">{$ui("Remark")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rateItems.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 px-4 text-center text-muted-foreground">
                    {$ui("No rate items recorded")}
                  </td>
                </tr>
              ) : (
                rateItems.map((item: any, idx: number) => (
                  <tr key={`${item.name}-${idx}`} className="hover:bg-accent transition-colors">
                    <td className="py-2 px-4 text-center text-foreground font-medium">{idx + 1}</td>
                    <td className="py-2 px-4 text-foreground font-medium">{item.name}</td>
                    <td className="py-2 px-4">
                      <div className="w-full max-w-[110px] px-3 py-1.5 rounded-md border border-input bg-muted text-xs text-foreground">
                        {typeof item.amount === "number" ? item.amount.toFixed(2) : item.amount || "0.00"}
                      </div>
                    </td>
                    <td className="py-2 px-4 text-muted-foreground">{item.remark || ""}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION 5: ATTACHMENT INFO */}
      <div className="bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-border p-6 shadow-xs">
        <h2 className="text-sm font-bold text-[#0284c7] uppercase tracking-wider mb-5">{$ui("ATTACHMENT INFO")}</h2>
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
                <span className="inline-flex items-center gap-1"><CloudArrowUpIcon className="size-4 shrink-0" aria-hidden="true" />{$ui("Drop file here or")}{" "}<strong className="text-sky-600 font-medium cursor-pointer">{$ui("Browse")}</strong></span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
