import { useUiText } from "@/hooks/useUiText";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";
import { approvalApi } from "./api";
import type { RemoveAction, SaveAction } from "./settingsActions";
import { approvalModuleName } from "./settingsNames";
import { primaryClass } from "./styles";
import type { ApprovalAssignment, ApprovalSettings } from "./types";

const approvalConditionChipClasses = {
  AND: "bg-primary/10 text-primary",
  OR: "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
};

type Props = {
  settings: ApprovalSettings;
  busy: boolean;
  onCreate: () => void;
  onView: (assignment: ApprovalAssignment) => void;
  onEdit: (assignment: ApprovalAssignment) => void;
  mutate: SaveAction;
  remove: RemoveAction;
};

/** Assignments tab: which flow each module uses, for which scope and in which order, with row actions. */
export function AssignmentsTab({ settings, busy, onCreate, onView, onEdit, mutate, remove }: Props) {
  const $ui = useUiText();
  const canCreate = settings.flows.some(row => row.is_active) && Object.keys(settings.modules).length > 0;

  return (
    <div className="space-y-3">
      <div className="flex justify-end"><button type="button" className={primaryClass} disabled={!canCreate} onClick={onCreate}>{$ui("Assign Approval Flow")}</button></div>
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[50rem] table-fixed text-left text-sm">
          <colgroup>
            <col className="w-[12%]" />
            <col className="w-[15%]" />
            <col />
            <col className="w-[10%]" />
            <col className="w-[8%]" />
            <col className="w-20" />
          </colgroup>
          <thead className="bg-muted/50">
            <tr>
              <th scope="col" className="p-3 font-semibold">{$ui("Module")}</th>
              <th scope="col" className="p-3 font-semibold">{$ui("Approval Flow")}</th>
              <th scope="col" className="p-3 font-semibold">{$ui("Scope")}</th>
              <th scope="col" className="p-3 font-semibold">{$ui("Order")}</th>
              <th scope="col" className="p-3 font-semibold">{$ui("Status")}</th>
              <th scope="col" className="p-3 text-right font-semibold">{$ui("Actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {settings.assignments.map(row => {
              const template = settings.flows.find(item => item.id === row.flow_id);
              const conditions = (["AND", "OR"] as const).filter(condition =>
                template?.steps.some(step => step.mode === condition)
              );
              const scope = [
                ...row.business_units, ...row.sites, ...row.departments, ...row.positions,
                ...row.employee_types,
              ];
              const scopeText = scope.join(" · ") || $ui("All");
              return <tr key={row.id}><td className="p-3 font-medium">{approvalModuleName(settings, row.module, $ui)}</td>
                <td className="p-3">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="min-w-0 break-words">{template?.name}</span>
                    {conditions.map(condition => (
                      <span key={condition} className={`rounded-full px-2 py-0.5 text-xs font-semibold ${approvalConditionChipClasses[condition]}`}>
                        {condition}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="p-3"><div className="truncate" title={scopeText}>{scopeText}</div></td><td className="p-3">{row.priority}</td><td className="p-3">{$ui(row.is_active && template?.is_active ? "Active" : "Inactive")}</td>
                <td className="p-3 text-right">
                  <DropdownMenu modal={false}>
                    <DropdownMenuTrigger asChild>
                      <button type="button" id={`assignment-actions-${row.id}`} disabled={busy} aria-label={$ui("Actions")} title={$ui("Actions")}
                        className="inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 data-[state=open]:bg-accent max-md:size-11">
                        <i className="ri-more-2-fill text-lg" aria-hidden="true" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem className="gap-2" onSelect={() => onView(row)}>
                        <i className="ri-eye-line" aria-hidden="true" />{$ui("View")}
                      </DropdownMenuItem>
                      <DropdownMenuItem className="gap-2" onSelect={() => onEdit(row)}>
                        <i className="ri-pencil-line" aria-hidden="true" />{$ui("Edit")}
                      </DropdownMenuItem>
                      {row.is_active && (
                        <DropdownMenuItem className="gap-2" onSelect={() => void mutate(() => approvalApi.saveAssignment({ ...row, is_active: false }), $ui("Approval assignment deactivated"))}>
                          <i className="ri-forbid-line" aria-hidden="true" />{$ui("Deactivate")}
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem className="gap-2 text-destructive focus:text-destructive" onSelect={() => void remove(() => approvalApi.deleteAssignment(row.id!), $ui("Delete this approval assignment?"), $ui("Approval assignment deleted"))}>
                        <i className="ri-delete-bin-line" aria-hidden="true" />{$ui("Delete")}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </td>
              </tr>;
            })}
            {!settings.assignments.length && <tr><td colSpan={6} className="p-5 text-center text-muted-foreground">{$ui("No approval flows assigned")}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
