import { useRef, useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { Dialog, DialogContent, DialogTitle } from "@/shared/components/ui/dialog";
import type { AssetRecordInfo, Employee, ITAsset } from "../../types";

type Mode = "assign" | "return";
interface Props {
  mode: Mode;
  assets: ITAsset[];
  employees: Employee[];
  onClose: () => void;
  initialAssetId?: string;
  onAssign: (asset: ITAsset, employeeId: string, record?: AssetRecordInfo) => Promise<boolean>;
  onReturn: (asset: ITAsset, record?: AssetRecordInfo) => Promise<boolean>;
}

export function AssetAssignmentModal({ mode, assets, employees, initialAssetId = "", onClose, onAssign, onReturn }: Props) {
  const $ui = useUiText();
  const [assetId, setAssetId] = useState(initialAssetId);
  const [employeeId, setEmployeeId] = useState("");
  const [saving, setSaving] = useState(false);
  const [date, setDate] = useState(() => new Date().toLocaleDateString("en-CA"));
  const [remark, setRemark] = useState("");
  const pending = useRef(false);
  const choices = assets.filter(asset => mode === "assign" ? !asset.employee_id && asset.status === "inventory" : !!asset.employee_id);
  const selected = choices.find(asset => asset.id === assetId);
  const title = mode === "assign" ? "Assign Asset" : "Return Asset";

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected || (mode === "assign" && !employees.some(employee => employee.id === employeeId)) || pending.current) return;
    pending.current = true;
    setSaving(true);
    try {
      const saved = mode === "assign" ? await onAssign(selected, employeeId, { date, remark }) : await onReturn(selected, { date, remark });
      if (saved) onClose();
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={open => { if (!open && !pending.current) onClose(); }}>
      <DialogContent data-asset-dialog="" aria-describedby={undefined}>
        <div className="asset-dialog-header">
          <DialogTitle className="asset-dialog-title">{$ui(title)}</DialogTitle>
        </div>
        <form onSubmit={submit} className="asset-dialog-form" aria-busy={saving}>
          <div className="asset-dialog-body">
            <div className="asset-form-row items-center">
              <label htmlFor="assignment-date">{$ui(mode === "assign" ? "Assign Date" : "Return Date")}</label>
              <input id="assignment-date" type="date" required value={date} disabled={saving} onChange={event => setDate(event.target.value)} className="w-full border bg-white" />
            </div>
            <div className="asset-form-row items-center">
              <label htmlFor="assignment-asset">{$ui("Asset")}</label>
              <select id="assignment-asset" required value={assetId} disabled={saving} onChange={event => setAssetId(event.target.value)} className="w-full border bg-white">
                <option value="">{$ui("Select Asset")}</option>
                {choices.map(asset => <option key={asset.id} value={asset.id}>{asset.name}{asset.asset_tag ? ` · ${asset.asset_tag}` : ""}</option>)}
              </select>
            </div>
            {choices.length === 0 && <p className="text-xs text-muted-foreground" role="status">{$ui(mode === "assign" ? "No available assets" : "No assigned assets")}</p>}
            {mode === "assign" ? (
              <div className="asset-form-row items-center">
                <label htmlFor="assignment-employee">{$ui("Assigned To")}</label>
                <select id="assignment-employee" required value={employeeId} disabled={saving} onChange={event => setEmployeeId(event.target.value)} className="w-full border bg-white">
                  <option value="">{$ui("Select Employee")}</option>
                  {employees.map(employee => <option key={employee.id} value={employee.id}>{employee.last_name} {employee.first_name}{employee.department ? ` · ${employee.department}` : ""}</option>)}
                </select>
              </div>
            ) : selected && (
              <div className="asset-form-row items-center">
                <span className="text-[11px] text-muted-foreground">{$ui("Assigned To")}</span>
                <span className="text-xs">{selected.employees ? `${selected.employees.last_name} ${selected.employees.first_name}` : $ui("Assigned User")}</span>
              </div>
            )}
            <div className="asset-form-row">
              <label htmlFor="assignment-remark">{$ui("Remark")}</label>
              <textarea id="assignment-remark" rows={3} maxLength={2000} value={remark} disabled={saving} onChange={event => setRemark(event.target.value)} className="w-full rounded border border-input bg-white px-3 py-2" />
            </div>
          </div>
          <div className="asset-dialog-footer">
            <button type="button" onClick={onClose} disabled={saving} className="border border-input bg-white text-foreground disabled:opacity-50">{$ui("Cancel")}</button>
            <button type="submit" disabled={saving || !selected || (mode === "assign" && !employeeId)} className="inline-flex items-center gap-2 disabled:opacity-50">
              {saving && <i className="ri-loader-4-line animate-spin" aria-hidden="true" />}
              {$ui(mode === "assign" ? "Assign" : "Return")}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
