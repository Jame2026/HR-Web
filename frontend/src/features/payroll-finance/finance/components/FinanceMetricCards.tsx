import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface FinanceMetricCardsProps {
  totalAmount: number;
  paidAmount: number;
  approvedAmount: number;
  pendingAmount: number;
  filteredCount: number;
  statusFilter: string;
  onFilterStatus: (status: string) => void;
}

export const FinanceMetricCards = memo(function FinanceMetricCards({
  totalAmount,
  paidAmount,
  approvedAmount,
  pendingAmount,
  filteredCount,
  statusFilter,
  onFilterStatus,
}: FinanceMetricCardsProps) {
  const $ui = useAppUiText();
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 mb-6">
      {/* Total Expenses */}
      <div
        onClick={() => onFilterStatus("all")}
        className={`bg-white border rounded-2xl p-4 transition-all cursor-pointer shadow-2xs hover:shadow-xs relative overflow-hidden group ${
          statusFilter === "all" ? "border-primary ring-2 ring-primary/10" : "border-border"
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-primary uppercase tracking-wider">{$ui("Total Expenses")}</span>
          <div className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
            <i className="ri-wallet-3-line text-sm" />
          </div>
        </div>
        <p className="text-2xl font-black text-primary mt-2">${$ui((totalAmount / 1000).toFixed(1))}k</p>
        <p className="text-[11px] text-muted-foreground mt-0.5">
          ${$ui(totalAmount.toLocaleString())}{" "}{$ui("across")}{" "}{filteredCount}{$ui("records")}</p>
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-primary" />
      </div>

      {/* Paid / Disbursed */}
      <div
        onClick={() => onFilterStatus("paid")}
        className={`bg-white border rounded-2xl p-4 transition-all cursor-pointer shadow-2xs hover:shadow-xs relative overflow-hidden group ${
          statusFilter === "paid" ? "border-emerald-500 ring-2 ring-emerald-500/10" : "border-border"
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">{$ui("Paid / Disbursed")}</span>
          <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <i className="ri-check-double-line text-sm" />
          </div>
        </div>
        <p className="text-2xl font-black text-emerald-700 mt-2">${$ui((paidAmount / 1000).toFixed(1))}k</p>
        <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Disbursed transactions")}</p>
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-emerald-500" />
      </div>

      {/* Approved (Pending Payment) */}
      <div
        onClick={() => onFilterStatus("approved")}
        className={`bg-white border rounded-2xl p-4 transition-all cursor-pointer shadow-2xs hover:shadow-xs relative overflow-hidden group ${
          statusFilter === "approved" ? "border-primary ring-2 ring-primary/10" : "border-border"
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-primary uppercase tracking-wider">{$ui("Approved")}</span>
          <div className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
            <i className="ri-checkbox-circle-line text-sm" />
          </div>
        </div>
        <p className="text-2xl font-black text-primary mt-2">${$ui((approvedAmount / 1000).toFixed(1))}k</p>
        <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Ready for payout")}</p>
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-primary" />
      </div>

      {/* Pending Review */}
      <div
        onClick={() => onFilterStatus("pending")}
        className={`bg-white border rounded-2xl p-4 transition-all cursor-pointer shadow-2xs hover:shadow-xs relative overflow-hidden group ${
          statusFilter === "pending" ? "border-amber-500 ring-2 ring-amber-500/10" : "border-border"
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-amber-600 uppercase tracking-wider">{$ui("Pending Review")}</span>
          <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
            <i className="ri-time-line text-sm" />
          </div>
        </div>
        <p className="text-2xl font-black text-amber-700 mt-2">${$ui((pendingAmount / 1000).toFixed(1))}k</p>
        <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Awaiting authorization")}</p>
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-amber-500" />
      </div>
    </div>
  );
});
