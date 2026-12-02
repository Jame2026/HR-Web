import { useState, useRef } from "react";
import { useUiText } from "@/hooks/useUiText";
import { Dialog, DialogContent, DialogTitle } from "@/shared/components/ui/dialog";
import type { AssignmentRecord } from "./assignmentRecords";

interface Props {
    record: AssignmentRecord;
    onSave: (record: AssignmentRecord, values: { date: string; remark: string }) => Promise<boolean>;
    onClose: () => void;
}
export function AssignmentRecordEditModal({ record, onSave, onClose }: Props) {
    const $ui = useUiText();
    const [date, setDate] = useState(record.date);
    const [remark, setRemark] = useState(record.remark);
    const [saving, setSaving] = useState(false);
    const pending = useRef(false);
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open && !pending.current) onClose();
            }}
        >
            <DialogContent data-asset-dialog="" aria-describedby={undefined}>
                <div className="asset-dialog-header">
                    <DialogTitle className="asset-dialog-title">
                        {$ui(record.kind === "Returned" ? "Edit Return" : "Edit Assignment")}
                    </DialogTitle>
                </div>
                <form
                    className="asset-dialog-form"
                    onSubmit={async (event) => {
                        event.preventDefault();
                        if (!date || pending.current) return;
                        pending.current = true;
                        setSaving(true);
                        try {
                            if (await onSave(record, { date, remark })) onClose();
                        } finally {
                            pending.current = false;
                            setSaving(false);
                        }
                    }}
                >
                    <div className="asset-dialog-body space-y-4">
                        <p className="text-sm">
                            {record.employeeName} · {record.assetName}
                        </p>
                        <div className="asset-form-row">
                            <label htmlFor="asset-record-date">{$ui("Date")}</label>
                            <input
                                id="asset-record-date"
                                type="date"
                                required
                                value={date}
                                disabled={saving}
                                onChange={(event) => setDate(event.target.value)}
                                className="w-full rounded border border-input bg-white px-3"
                            />
                        </div>
                        <div className="asset-form-row">
                            <label htmlFor="asset-record-remark">{$ui("Remark")}</label>
                            <textarea
                                id="asset-record-remark"
                                rows={3}
                                maxLength={2000}
                                value={remark}
                                disabled={saving}
                                onChange={(event) => setRemark(event.target.value)}
                                className="w-full rounded border border-input bg-white px-3 py-2"
                            />
                        </div>
                    </div>
                    <div className="asset-dialog-footer">
                        <button
                            type="button"
                            disabled={saving}
                            onClick={onClose}
                            className="border border-input bg-white"
                        >
                            {$ui("Cancel")}
                        </button>
                        <button type="submit" disabled={saving}>
                            {$ui(saving ? "Saving..." : "Save")}
                        </button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
