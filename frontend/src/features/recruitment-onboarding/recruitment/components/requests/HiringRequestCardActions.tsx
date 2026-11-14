import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { HiringRequest } from "../../types";
import { exportHiringRequestPdf } from "../../exports/exportHiringRequestPdf";

interface Props {
  request: HiringRequest;
  canActStage1: boolean;
  canActStage2: boolean;
  canActStage3: boolean;
  canActStage4: boolean;
  canEdit?: boolean;
  canDelete: boolean;
  onOpenDecision: (req: HiringRequest, action: "approved" | "rejected") => void;
  onEdit?: (req: HiringRequest) => void;
  onDelete?: (id: string) => void;
  onOpenExport?: (req: HiringRequest, mode: "full_requisition" | "job_description") => void;
}

export const HiringRequestCardActions = memo(function HiringRequestCardActions({
  request: r,
  canActStage1,
  canActStage2,
  canActStage3,
  canActStage4,
  canEdit = false,
  canDelete,
  onOpenDecision,
  onEdit,
  onDelete,
  onOpenExport,
}: Props) {
  const $ui = useAppUiText();
  return (
    <div className="flex items-center gap-1.5 lg:flex-col shrink-0 pt-2.5 lg:pt-0 border-t lg:border-t-0 border-border">
      <button
        type="button"
        onClick={() => (onOpenExport ? onOpenExport(r, "full_requisition") : exportHiringRequestPdf(r, { mode: "full_requisition", buLogo: "" }))}
        title={$ui("Export Official Personnel Requisition PDF Form (with Multi-Stage Approvals)")}
        className="flex-1 lg:w-40 py-1.5 px-2.5 rounded-lg bg-blue-50 hover:bg-blue-100/80 text-primary font-bold text-[11px] flex items-center justify-center gap-1.5 border border-blue-200 hover:border-primary cursor-pointer shadow-2xs transition-all"
      >
        <i className="ri-file-pdf-2-line text-rose-600 text-xs" />{$ui("Export PDF Form")}</button>

      {onEdit && canEdit && (
        <button
          type="button"
          onClick={() => onEdit(r)}
          title={$ui("Edit Requisition Details")}
          className="flex-1 lg:w-40 py-1.5 px-2.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-[11px] flex items-center justify-center gap-1.5 border border-amber-200 hover:border-amber-400 cursor-pointer shadow-2xs transition-all"
        >
          <i className="ri-edit-line text-amber-600 text-xs" />{$ui("Edit Requisition")}</button>
      )}

      {canActStage1 && (
        <>
          <button
            onClick={() => onOpenDecision(r, "approved")}
            className="flex-1 lg:w-40 py-1.5 px-2.5 rounded-lg bg-primary hover:bg-[#1B2B5A] text-primary-foreground font-bold text-[11px] flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
          >
            <i className="ri-checkbox-circle-line text-xs" />{$ui("Approve Requisition")}</button>
          <button
            onClick={() => onOpenDecision(r, "rejected")}
            className="flex-1 lg:w-40 py-1.5 px-2.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] flex items-center justify-center gap-1.5 border border-rose-200 cursor-pointer"
          >
            <i className="ri-close-line text-xs" />{$ui("Reject Requisition")}</button>
        </>
      )}

      {canActStage2 && (
        <>
          <button
            onClick={() => onOpenDecision(r, "approved")}
            className="flex-1 lg:w-40 py-1.5 px-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold text-[11px] flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
          >
            <i className="ri-user-star-line text-xs" />{$ui("HR Review & Endorse")}</button>
          <button
            onClick={() => onOpenDecision(r, "rejected")}
            className="flex-1 lg:w-40 py-1.5 px-2.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] flex items-center justify-center gap-1.5 border border-rose-200 cursor-pointer"
          >
            <i className="ri-close-line text-xs" />{$ui("Reject Requisition")}</button>
        </>
      )}

      {canActStage3 && (
        <>
          <button
            onClick={() => onOpenDecision(r, "approved")}
            className="flex-1 lg:w-40 py-1.5 px-2.5 rounded-lg bg-purple-700 hover:bg-purple-800 text-white font-bold text-[11px] flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
          >
            <i className="ri-shield-star-line text-xs" />{$ui("HR Director Approve")}</button>
          <button
            onClick={() => onOpenDecision(r, "rejected")}
            className="flex-1 lg:w-40 py-1.5 px-2.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] flex items-center justify-center gap-1.5 border border-rose-200 cursor-pointer"
          >
            <i className="ri-close-line text-xs" />{$ui("Reject Requisition")}</button>
        </>
      )}

      {canActStage4 && (
        <>
          <button
            onClick={() => onOpenDecision(r, "approved")}
            className="flex-1 lg:w-40 py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
          >
            <i className="ri-vip-crown-line text-xs" />{$ui("Authorize & Go Live")}</button>
          <button
            onClick={() => onOpenDecision(r, "rejected")}
            className="flex-1 lg:w-40 py-1.5 px-2.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] flex items-center justify-center gap-1.5 border border-rose-200 cursor-pointer"
          >
            <i className="ri-close-line text-xs" />{$ui("Reject Requisition")}</button>
        </>
      )}

      {onDelete && canDelete && (
        <button
          onClick={() => onDelete(r.id)}
          title={$ui("Delete Requisition")}
          className="py-1.5 px-2.5 rounded-lg bg-muted hover:bg-rose-50 text-muted-foreground hover:text-rose-600 font-bold text-[11px] flex items-center justify-center gap-1.5 border border-border hover:border-rose-200 cursor-pointer lg:w-40 transition-colors"
        >
          <i className="ri-delete-bin-line text-xs" />{$ui("Delete Requisition")}</button>
      )}
    </div>
  );
});
