import { AssetRequestStatus, AssetRequestAction } from '../../assetRequestEnums';
export { AssetRequestStatus, AssetRequestAction } from '../../assetRequestEnums';
import type { ITAsset } from '../../types';
export interface AssetWorkflowRequest {
    approval_mode?: 'AND' | 'OR';
    id: string;
    revision: string;
    kind?: 'purchase' | 'repair';
    branch_id: string;
    created_by_name?: string;
    employee_name?: string;
    category_id?: string;
    category_name: string;
    quantity: number;
    repair_work?: string | null;
    repair_accessories?: string | null;
    asset_description?: string | null;
    asset_warranty_to?: string | null;
    asset_details?: Partial<
        Omit<ITAsset, 'id' | 'branch_id' | 'employee_id' | 'employees' | 'branches' | 'status' | 'attachments'>
    >;
    specifications?: string;
    requested_for?: string | null;
    vendor_supplier?: string | null;
    asset_serial_number?: string | null;
    asset_holder?: string | null;
    asset_condition?: string | null;
    asset_location?: string | null;
    reason: string;
    estimated_cost?: number;
    currency?: string;
    required_date?: string | null;
    status: AssetRequestStatus;
    asset_id?: string;
    asset_name?: string;
    asset_tag?: string | null;
    bu_name?: string;
    finance_name?: string;
    actual_cost?: number;
    actions: AssetRequestAction[];
    transitions?: Partial<Record<AssetRequestAction, AssetRequestStatus>>;
    attachments?: Array<{ name: string; url: string }>;
    history?: Array<{ action: string; actor_id: string; actor_name: string; at: string; remark: string }>;
    inventory_ids?: string[];
}
const statusLabels: Record<AssetRequestStatus, string> = {
    [AssetRequestStatus.PendingEither]: 'Pending BU or Finance Approval',
    [AssetRequestStatus.PendingBU]: 'Pending BU Approval',
    [AssetRequestStatus.PendingFinance]: 'Pending Finance Approval',
    [AssetRequestStatus.Approved]: 'Approved',
    [AssetRequestStatus.Purchased]: 'Purchased',
    [AssetRequestStatus.Received]: 'Received into Inventory',
    [AssetRequestStatus.InRepair]: 'Repair in Progress',
    [AssetRequestStatus.Completed]: 'Repair Completed',
    [AssetRequestStatus.Rejected]: 'Rejected',
    [AssetRequestStatus.Cancelled]: 'Cancelled',
};
const actionLabels: Record<AssetRequestAction, string> = {
    [AssetRequestAction.Approve]: 'Approve',
    [AssetRequestAction.Reject]: 'Reject',
    [AssetRequestAction.Cancel]: 'Cancel Request',
    [AssetRequestAction.MarkPurchased]: 'Mark Purchased',
    [AssetRequestAction.Receive]: 'Receive into Inventory',
    [AssetRequestAction.StartRepair]: 'Start Repair',
    [AssetRequestAction.CompleteRepair]: 'Complete Repair',
};
export const statusLabel = (status: string) => statusLabels[status as AssetRequestStatus] || status;
export const actionLabel = (action: string) => actionLabels[action as AssetRequestAction] || action;
