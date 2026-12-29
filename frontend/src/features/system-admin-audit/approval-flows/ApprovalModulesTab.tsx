import { useUiText } from "@/hooks/useUiText";
import { approvalApi, type ApprovalModuleEntry, type ApprovalSettings } from "./api";
import { ApprovalModuleForm } from "./ApprovalModuleForm";
import type { RemoveAction, RenderHeaderAction, SaveAction } from "./settingsActions";
import { secondaryClass } from "./styles";

type Props = {
  renderHeaderAction: RenderHeaderAction;
  editing: string | null;
  setEditing: (value: string | null) => void;
  modules: ApprovalModuleEntry[];
  moduleChoices: ApprovalSettings["moduleChoices"];
  busy: boolean;
  mutate: SaveAction;
  remove: RemoveAction;
};

export function ApprovalModulesTab({ renderHeaderAction, editing, setEditing, modules, moduleChoices, busy, mutate, remove }: Props) {
  const $ui = useUiText();
  const editedModule = editing && editing !== "new" ? modules.find(module => module.code === editing) : undefined;
  const available = moduleChoices.filter(choice => !modules.some(module => module.code === choice.code));

  if (editing === "new" || editedModule) {
    return <ApprovalModuleForm key={editedModule?.code ?? "new"} editedModule={editedModule} available={available}
      moduleChoices={moduleChoices} busy={busy} mutate={mutate} close={() => setEditing(null)} />;
  }

  return (
    <div className="space-y-3">
      {renderHeaderAction($ui("Create Module"), () => setEditing("new"), !available.length)}
      {!available.length && (
        <p role="status" className="text-sm text-muted-foreground sm:text-right">
          {moduleChoices.length
            ? $ui("All available modules have already been added.")
            : $ui("No modules are available to add right now.")}
        </p>
      )}
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/50">
            <tr>
              {["Module Name", "Module Code", "Status"].map(label => (
                <th key={label} scope="col" className="p-3 font-semibold">{$ui(label)}</th>
              ))}
              <th scope="col" className="p-3 text-right font-semibold">{$ui("Actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {modules.map(module => (
              <tr key={module.code}>
                <td className="break-words p-3 font-medium">{$ui(module.name)}</td>
                <td className="p-3 font-mono text-xs">{module.code}</td>
                <td className="p-3">{$ui(module.needsDatabaseUpdate ? "Needs database update" : module.connected ? "Connected" : "Planned")}</td>
                <td className="p-3">
                  <div className="flex justify-end gap-2 whitespace-nowrap">
                    <button type="button" className={secondaryClass} disabled={busy}
                      onClick={() => setEditing(module.code)}>{$ui("Edit")}</button>
                    <button type="button" className={secondaryClass} disabled={busy}
                      onClick={() => void remove(
                        () => approvalApi.deleteModule(module.code),
                        $ui(module.connected ? "Delete this approval module and deactivate its assignments?" : "Delete this approval module?"),
                        $ui("Approval module deleted"),
                      )}>{$ui("Delete")}</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
