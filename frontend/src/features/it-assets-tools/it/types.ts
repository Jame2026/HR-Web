export interface Employee {
    id: string;
    first_name: string;
    last_name: string;
    /** Preferred name (same as the Leave form shows), e.g. "Kos Koeuk". */
    display_name?: string | null;
    department: string;
    division?: string | null;
    role?: string;
    avatar_url?: string | null;
    employee_code?: string | null;
    position?: string | null;
    employee_level?: string | null;
    employment_type?: string | null;
    contract_type?: string | null;
    join_date?: string | null;
    status?: string;
    branch_id?: string | null;
    line_manager?: string | null;
    reports_to?: string | null;
    head_of_department_id?: string | null;
    work_locations?: { name: string } | null;
    site?: string | null;
    branches?: { name: string } | null;
    /** Resolved by the API for the employee card (Leave form layout). */
    supervisor_name?: string | null;
    head_of_department_name?: string | null;
}

export interface ITAssetAccessScope {
    tier: 'all' | 'branch' | 'department_division';
    canManage: boolean;
    canManageSettings: boolean;
    departments: string[];
    divisions: string[];
}

export interface AssetRecordAttachment {
    name: string;
    url: string;
}

export interface AssetRecordInfo {
    date?: string;
    remark?: string;
    assign_note?: string;
    return_note?: string;
    attachments?: AssetRecordAttachment[];
    expected_assignment_id?: string;
    assign_for?: 'Full Day' | 'Half Day' | 'Hourly';
    to_date_never?: boolean;
    to_date?: string | null;
}
export interface AssetBatchAssignment {
    employee_id: string;
    assignments: Array<AssetRecordInfo & { asset_id: string }>;
}
export interface AssetBatchReturn {
    employee_id: string;
    date: string;
    remark: string;
    attachments?: AssetRecordAttachment[];
    assets: Array<{ asset_id: string; expected_assignment_id: string | null; return_note?: string }>;
}

export interface Branch {
    id: string;
    name: string;
}

export type AssetSystemState = 'inventory' | 'active' | 'maintenance' | 'retired';
export type AssetStatusColor = 'blue' | 'green' | 'amber' | 'red' | 'purple' | 'slate' | `#${string}`;
export interface AssetStatusDefinition {
    id: string;
    name: string;
    system_state: AssetSystemState;
    color: AssetStatusColor;
    is_active: boolean;
    is_system: boolean;
    version: number;
}

export interface ITAsset {
    asset_status_id?: string | null;
    status_definition?: AssetStatusDefinition | null;
    imei?: string | null;
    phone_number?: string | null;
    use_for?: string | null;
    brand?: string | null;
    branch_model?: string | null;
    specs?: string | null;
    lifecycle_years?: number | null;
    vendor_supplier?: string | null;
    vendor_phone?: string | null;
    vendor_telegram?: string | null;
    warranty_years?: number | null;
    warranty_from?: string | null;
    warranty_to?: string | null;
    id: string;
    name: string;
    asset_tag: string;
    type: string;
    category?: string;
    purchase_date?: string | null;
    description?: string | null;
    condition_notes?: string | null;
    condition?: 'New' | 'Good' | 'Fair' | 'Poor' | 'Damaged' | string;
    price?: number;
    price_currency?: string;
    site?: string | null;
    photo_url?: string | null;
    attachments?: Array<{ name: string; url: string; size?: number; type?: string; key?: string }>;
    employee_id: string | null;
    branch_id: string | null;
    status: 'active' | 'inventory' | 'maintenance' | 'retired' | string;
    serial_number: string | null;
    created_at?: string;
    employees?: {
        id: string;
        first_name: string;
        last_name: string;
        display_name?: string | null;
        department?: string;
        division?: string | null;
        avatar_url?: string | null;
    } | null;
    branches?: { id?: string; name: string } | null;
}

export interface ITTicket {
    id: string;
    title: string;
    requester_name: string;
    priority: 'low' | 'medium' | 'high' | 'critical' | string;
    status: 'open' | 'in_progress' | 'resolved' | 'closed' | string;
    category: string;
    description: string | null;
    branch_id?: string | null;
    created_at: string;
    resolved_at: string | null;
    branches?: { id?: string; name: string } | null;
}

export interface AssetFormState {
    asset_status_id?: string;
    imei?: string;
    phone_number?: string;
    quantity: number | string;
    use_for: string;
    brand: string;
    branch_model: string;
    specs: string;
    lifecycle_years: number | string;
    vendor_supplier: string;
    vendor_phone: string;
    vendor_telegram: string;
    warranty_years: number | string;
    warranty_months: number | string;
    warranty_from: string;
    warranty_to: string;
    name: string;
    asset_tag: string;
    type: string;
    category: string;
    purchase_date: string;
    description: string;
    condition: string;
    condition_notes?: string;
    price: number | string;
    price_currency: string;
    site: string;
    branch_id: string;
    employee_id: string;
    status: string;
    serial_number: string;
    photo_url?: string | null;
    attachments?: Array<{ name: string; url: string; size?: number; type?: string; key?: string }>;
}

export interface TicketFormState {
    title: string;
    requester_name: string;
    priority: string;
    category: string;
    description: string;
    branch_id?: string;
}

export type ITTabType =
    | 'assets'
    | 'categories'
    | 'assignments'
    | 'movement'
    | 'history'
    | 'report'
    | 'requests'
    | 'tickets'
    | 'security'
    | 'stationery'
    | 'settings';

export interface AssetLocation {
    id: string;
    name: string;
    remark?: string;
    status: 'Active' | 'Inactive';
    /** The business unit this location belongs to (the Locations list spans every BU). */
    branchId?: string;
    businessUnit?: string;
}

export interface AssetConditionItem {
    id: string;
    name: string;
    remark?: string;
    status: 'Active' | 'Inactive';
}

export interface StationeryItem {
    id: string;
    name: string;
    category: string;
    sku: string;
    stock_quantity: number;
    min_stock_level: number;
    unit: string;
    unit_cost?: number | null;
    location?: string | null;
    branch_id?: string | null;
    created_at?: string;
    updated_at?: string;
}

export interface StationeryRequest {
    id: string;
    item_id: string;
    item_name: string;
    requested_by_id?: string | null;
    requested_by_name: string;
    department: string;
    quantity: number;
    purpose?: string | null;
    status: 'pending' | 'approved' | 'rejected' | 'issued';
    urgency: 'normal' | 'urgent';
    branch_id?: string | null;
    created_at: string;
    approved_by?: string | null;
    approved_at?: string | null;
    rejection_reason?: string | null;
}

export interface StationeryItemFormState {
    name: string;
    category: string;
    sku: string;
    stock_quantity: number;
    min_stock_level: number;
    unit: string;
    unit_cost: number | '';
    location: string;
    branch_id: string;
}

export interface StationeryRequestFormState {
    item_id: string;
    requested_by_name: string;
    department: string;
    quantity: number;
    purpose: string;
    urgency: 'normal' | 'urgent';
    branch_id: string;
}

export interface AssetHistoryEvent {
    revision?: string;
    assignment_record?: { assignment_id?: string; assigned_at?: string | null; effective_date?: string | null; assign_note?: string | null; return_note?: string | null };
    id: string;
    entity_id: string;
    action: string;
    created_at: string;
    actor_name: string | null;
    description: string | null;
    metadata: {
        asset_name?: string;
        asset_tag?: string | null;
        asset_branch_name?: string | null;
        photo_url?: string | null;
        brand?: string | null;
        branch_model?: string | null;
        specs?: string | null;
        use_for?: string | null;
        asset_type?: string | null;
        asset_status?: string | null;
        asset_status_id?: string | null;
        accessory?: string | null;
        employee_id?: string | null;
        employee_name?: string | null;
        department?: string | null;
        condition?: string | null;
        condition_notes?: string | null;
        assignment_id?: string;
        assigned_at?: string | null;
        effective_date?: string;
        reverted?: boolean;
        assign_for?: string | null;
        to_date_never?: boolean | null;
        to_date?: string | null;
        remark?: string | null;
        return_note?: string | null;
        assign_note?: string | null;
        employee_code?: string | null;
        employee_branch_name?: string | null;
        position?: string | null;
        employment_type?: string | null;
        contract_type?: string | null;
        join_date?: string | null;
        avatar_url?: string | null;
        site?: string | null;
        asset_category?: string | null;
        asset_category_type?: string | null;
        serial_number?: string | null;
        record_id?: string;
        attachments?: Array<{ name: string; url: string }>;
        // Asset Change Status ('Status Changed' events)
        transfer_state?: string;
        applied_at?: string;
        status_type_id?: string | null;
        from_branch_id?: string | null;
        to_branch_id?: string | null;
        status_type?: string | null;
        from_branch_name?: string | null;
        to_branch_name?: string | null;
        from_site?: string | null;
        to_site?: string | null;
        previous_revision?: string;
        record_action?: string;
    } | null;
}

/** Values sent when editing an assignment/return record; a new employee or asset replaces the record. */
export interface AssetRecordEdit {
    date: string;
    remark: string;
    return_note?: string;
    assign_note?: string;
    attachments?: AssetRecordAttachment[];
    employee_id?: string;
    asset_id?: string;
    assign_for?: "Full Day" | "Half Day" | "Hourly";
    to_date_never?: boolean;
    to_date?: string | null;
}
