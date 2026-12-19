import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Employee } from "../../types";
import { useOvertimeTypes } from "../../hooks/useOvertimeTypes";
import { DirectOvertimeForm } from "./DirectOvertimeForm";

export interface CreateOvertimeFormProps {
  onBack: () => void;
  employees: Employee[];
  initialDate?: string;
  initialEmployeeId?: string;
  isEmployeeFixed?: boolean;
  onSaved?: () => Promise<void> | void;
  activeBranchId?: string | null;
  formMode?: "direct" | "request" | "request_for";
}

export const CreateOvertimeForm = memo(function CreateOvertimeForm(props: Readonly<CreateOvertimeFormProps>) {
  const ui = useAppUiText();
  const { types, failed } = useOvertimeTypes();
  if (!types) {
    return (
      <div className="space-y-4 p-5">
        <button type="button" className="rounded-lg border px-4 py-2" onClick={props.onBack}>{ui("Back")}</button>
        <output className="block">{failed ? ui("An unexpected error occurred.") : ui("Loading...")}</output>
      </div>
    );
  }
  const typeNames = types.map(type => type.name);
  return <DirectOvertimeForm key={props.formMode ?? "direct"} {...props} typeNames={typeNames} />;
});
