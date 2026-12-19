import type { OvertimeAction } from "./OvertimeActionDialog";
import type { OvertimeRecord } from "./OvertimeRecords";

export function overtimeActions(record: OvertimeRecord, choose: (action: OvertimeAction) => void) {
  const pending = record.status === "pending";
  const canDecide = record.can_decide && pending;
  return {
    onVoid: record.can_void && pending ? () => choose("void") : undefined,
    onApprove: canDecide ? () => choose("approve") : undefined,
    onReject: canDecide ? () => choose("reject") : undefined,
    onDelete: record.can_delete ? () => choose("delete") : undefined,
  };
}
