import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { EmptyState } from "../../ui";

interface OffersEmptyStateProps {
  onOpenCreateProposal: () => void;
}

export const OffersEmptyState = memo(function OffersEmptyState({
  onOpenCreateProposal,
}: OffersEmptyStateProps) {
  const $ui = useAppUiText();
  return (
    <EmptyState
      icon="ri-mail-check-line"
      title={$ui("No offer letters yet")}
      description={$ui("Generate your first offer letter directly from candidate and requisition records without manual retyping.")}
    >
      <button
        type="button"
        onClick={onOpenCreateProposal}
        className="px-3.5 py-2 bg-primary hover:bg-primary text-primary-foreground rounded-sm text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
      >
        <i className="ri-add-line" aria-hidden="true" />{$ui("Create Salary Proposal")}</button>
    </EmptyState>
  );
});
