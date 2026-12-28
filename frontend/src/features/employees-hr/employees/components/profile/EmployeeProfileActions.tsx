import { useState } from "react";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Button } from "@/shared/components/ui/button";
import { useMovementsData } from "@/features/employees-hr/status-changes/hooks/useMovementsData";
import { getStoredChangeStatusTypes } from "@/features/employees-hr/status-changes/settings/useChangeStatusTypes";
import { CreateChangeStatusModal } from "../CreateChangeStatusModal";

type ChangeKind = "promote" | "transfer";

const STATUS_NAME_PATTERN: Record<ChangeKind, RegExp> = {
  promote: /promot/i,
  transfer: /transfer/i,
};

interface ChangeStatusFormProps {
  employeeId: string;
  kind: ChangeKind;
  onClose: () => void;
  onSaved: () => void;
}

/** Mounted only after a click, so the form's master data is not loaded with every profile view. */
function ChangeStatusForm({ employeeId, kind, onClose, onSaved }: Readonly<ChangeStatusFormProps>) {
  const { employees, branches, divisions, departments, positions, loading } = useMovementsData();
  const statusType = getStoredChangeStatusTypes().find((type) => STATUS_NAME_PATTERN[kind].test(type.name))?.name;

  if (loading) return null;

  return (
    <CreateChangeStatusModal
      isOpen
      onClose={onClose}
      employees={employees}
      branches={branches}
      divisions={divisions}
      departments={departments}
      positions={positions}
      preselectedEmployeeId={employeeId}
      preselectedStatusType={statusType}
      onSuccess={onSaved}
    />
  );
}

interface EmployeeProfileActionsProps {
  employeeId: string;
  onEdit?: () => void;
  canChangeStatus: boolean;
  onStatusSaved: () => void;
}

export function EmployeeProfileActions({
  employeeId,
  onEdit,
  canChangeStatus,
  onStatusSaved,
}: Readonly<EmployeeProfileActionsProps>) {
  const $ui = useAppUiText();
  const [kind, setKind] = useState<ChangeKind | null>(null);

  return (
    <>
      {canChangeStatus && (
        <>
          <Button type="button" variant="outline" onClick={() => setKind("promote")}>
            {$ui("Promote")}
          </Button>
          <Button type="button" variant="outline" onClick={() => setKind("transfer")}>
            {$ui("Transfer")}
          </Button>
        </>
      )}
      {onEdit && (
        <Button type="button" onClick={onEdit}>
          {$ui("Edit profile")}
        </Button>
      )}
      {kind && (
        <ChangeStatusForm employeeId={employeeId} kind={kind} onClose={() => setKind(null)} onSaved={onStatusSaved} />
      )}
    </>
  );
}
