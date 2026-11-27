import type { ITAsset } from '../../types';
export interface AssetWorkflowRequest {
  approval_mode?: 'AND' | 'OR';
  id: string; revision: string; kind?: 'purchase' | 'repair'; branch_id: string;
  created_by_name?: string; employee_name?: string; category_id?: string; category_name: string; quantity: number;
  repair_work?: string | null; repair_accessories?: string | null; asset_description?: string | null; asset_warranty_to?: string | null;
  asset_details?: Partial<Omit<ITAsset, 'id' | 'branch_id' | 'employee_id' | 'employees' | 'branches' | 'status' | 'attachments'>>;
  specifications?: string; requested_for?: string | null; vendor_supplier?: string | null;
  asset_serial_number?: string | null; asset_holder?: string | null; asset_condition?: string | null; asset_location?: string | null;
  reason: string; estimated_cost?: number; currency?: string; required_date?: string | null;
  status: string; asset_id?: string; asset_name?: string; asset_tag?: string | null;
  bu_name?: string; finance_name?: string; actual_cost?: number;
  actions: string[]; attachments?: Array<{ name: string; url: string }>;
  history?: Array<{ action: string; actor_id: string; actor_name: string; at: string; remark: string }>;
  inventory_ids?: string[];
}
export const statusLabel = (status: string) => ({
  pending_either: 'Pending BU or Finance Approval', pending_bu: 'Pending BU Approval', pending_finance: 'Pending Finance Approval', approved: 'Approved', purchased: 'Purchased',
  received: 'Received into Inventory', in_repair: 'Repair in Progress', completed: 'Repair Completed', rejected: 'Rejected', cancelled: 'Cancelled',
}[status] || status);
export const actionLabel = (action: string) => ({ approve: 'Approve', reject: 'Reject', cancel: 'Cancel Request', mark_purchased: 'Mark Purchased', receive: 'Receive into Inventory', start_repair: 'Start Repair', complete_repair: 'Complete Repair' }[action] || action);
