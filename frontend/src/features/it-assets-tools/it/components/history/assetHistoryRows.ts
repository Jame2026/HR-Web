import { buildAssignmentRecords } from '../assignments/assignmentRecords';
import { parseRecordAttachments } from '../assignments/assignmentAttachments';
import { normalizeAssetNoteFields } from '../../assetRecordNotes';
import type { AssetHistoryEvent, Employee, ITAsset } from "../../types";
import type { AssetCategoryCardConfig } from "../../constants";

export type HistorySearchField = "name" | "category" | "tag" | "serialNumber";
export interface HistoryFilters {
    action: string;
    category: string;
    condition: string;
    site: string;
    from: string;
    to: string;
}
export const EMPTY_HISTORY_FILTERS: HistoryFilters = {
    action: "all",
    category: "all",
    condition: "all",
    site: "all",
    from: "",
    to: "",
};
export function historyActionLabel(action: string) {
    return action === "Assigned" ? "Assignment" : action === "Returned" ? "Return" : action;
}
type HistoryMetadata = NonNullable<AssetHistoryEvent["metadata"]>;
type ComparisonValue = string | null | undefined;
export type AssetHistoryComparison = [label: string, oldValue: ComparisonValue, newValue: ComparisonValue];

const ASSET_COMPARISON_FIELDS = [
    ["Business Unit (BU)", "asset_branch_name"],
    ["Brand", "brand"],
    ["Asset Model", "branch_model"],
    ["Serial Number", "serial_number"],
    ["Use For", "use_for"],
    ["Specs", "specs"],
    ["Category", "asset_category"],
    ["Type", "asset_category_type"],
    ["Asset Tag ID", "asset_tag"],
    ["Physical Location / Branch", "site"],
    ["Condition", "condition"],
    ["Condition Notes", "condition_notes"],
    ["Accessory", "accessory"],
] as const satisfies ReadonlyArray<readonly [string, keyof HistoryMetadata]>;

function recordedValue(metadata: HistoryMetadata | undefined, key: keyof HistoryMetadata): ComparisonValue {
    const value = metadata?.[key];
    if (typeof value === "string") return value;
    return value === null ? null : undefined;
}

export interface AssetHistoryRow {
    id: string;
    date: string;
    timestamp: string;
    effectiveDate: string;
    action: string;
    category: string;
    categoryType: string;
    name: string;
    tag: string;
    serialNumber: string;
    condition: string;
    site: string;
    remark: string;
    verificationNotes?: string;
    assignCondition: string;
    returnCondition: string;
    attachments: ReturnType<typeof parseRecordAttachments>;
    assignAttachments: ReturnType<typeof parseRecordAttachments>;
    businessUnit: string;
    brand: string;
    model: string;
    useFor: string;
    specs: string;
    accessory: string;
    conditionNotes: string;
    photoUrl: string;
    transferFrom: string;
    transferTo: string;
    actor: string;
    employee: string;
    description: string;
    assetId: string;
    employeeCode: string;
    department: string;
    position: string;
    assignedDate: string;
    assignFor: string;
    toDate: string;
    toDateNever: boolean;
    comparison: AssetHistoryComparison[];
    employeeComparison: AssetHistoryComparison[];
    remarkComparison: AssetHistoryComparison;
}

export function buildAssetHistoryRows(
    history: AssetHistoryEvent[],
    assets: ITAsset[],
    categories: AssetCategoryCardConfig[],
    employees: Employee[] = [],
): AssetHistoryRow[] {
    const assignments = buildAssignmentRecords(assets, history, employees);
    const events = new Map(history.map((event) => [event.id, event]));
    const employeeMap = new Map(employees.map((employee) => [employee.id, employee]));
    const assetMap = new Map(assets.map((asset) => [asset.id, asset]));
    const previousByEvent = new Map<string, AssetHistoryEvent>();
    const latestByAsset = new Map<string, AssetHistoryEvent>();
    for (const event of [...history].sort((left, right) => Date.parse(left.created_at) - Date.parse(right.created_at))) {
        const assetId = events.get(event.metadata?.record_id || "")?.entity_id || event.entity_id;
        const previous = latestByAsset.get(assetId);
        if (previous && Date.parse(previous.created_at) < Date.parse(event.created_at)) {
            previousByEvent.set(event.id, previous);
        }
        latestByAsset.set(assetId, event);
    }
    return history.map((event) => {
        const source = event.metadata?.record_id ? events.get(event.metadata.record_id) : undefined;
        const revisions: NonNullable<AssetHistoryEvent["metadata"]>[] = [];
        const seen = new Set([event.id]);
        let previousId = source ? event.metadata?.previous_revision : undefined;
        while (previousId && previousId !== source?.id && !seen.has(previousId)) {
            seen.add(previousId);
            const previous = events.get(previousId);
            if (!previous?.metadata || !source || previous.metadata.record_id !== source.id) break;
            revisions.unshift(previous.metadata);
            previousId = previous.metadata.previous_revision;
        }
        const priorRevision = Object.assign({}, normalizeAssetNoteFields(source?.metadata), ...revisions.map(normalizeAssetNoteFields)) as HistoryMetadata;
        const metadata = { ...priorRevision, ...normalizeAssetNoteFields(event.metadata) } as HistoryMetadata;
        const asset = assetMap.get(source?.entity_id || event.entity_id);
        // Snapshot nulls remain unknown; only older events missing a field use current reference data.
        const field = (key: keyof NonNullable<AssetHistoryEvent["metadata"]>, fallback = "") => {
            if (Object.hasOwn(metadata, key)) return typeof metadata[key] === "string" ? (metadata[key] as string) : "";
            return fallback;
        };
        const category = field("asset_category", asset?.category || "");
        const categoryType = categories.find((item) => item.name === category)?.subType || "";
        const auditDate = new Date(event.created_at).toLocaleDateString("en-CA", { timeZone: 'Asia/Phnom_Penh' });
        const action = source?.action ?? event.action;
        const linkedAssignment = assignments.find(record => record.kind === 'Assigned' &&
            !!metadata.assignment_id && record.assignmentId === metadata.assignment_id &&
            record.assetId === (source?.entity_id || event.entity_id) && record.employeeId === metadata.employee_id);
        const transfer = !!metadata.status_type;
        const location = (side: 'from' | 'to') => [field(`${side}_branch_name`), field(`${side}_site`)].filter(Boolean).join(' · ');
        const lifecycle = event.action === "Assigned" || event.action === "Returned";
        const assignmentDate =
            event.action === "Assigned" && field("assigned_at")
                ? field("assigned_at").slice(0, 10)
                : "";
        const returnAssignment = linkedAssignment && events.get(linkedAssignment.sourceId);
        let before: HistoryMetadata | undefined;
        if (source && previousId === source.id) {
            before = priorRevision;
        } else if (!source && action === "Returned") {
            before = returnAssignment?.metadata ?? undefined;
        } else if (!source && action === "Updated") {
            const previous = previousByEvent.get(event.id)?.metadata;
            if (previous?.asset_name && !previous.status_type && !previous.record_id) before = previous;
        }
        const compare = (label: string, oldKey: keyof HistoryMetadata, newKey = oldKey): AssetHistoryComparison =>
            [label, recordedValue(before, oldKey), recordedValue(metadata, newKey)];
        const employeeComparison = [
            compare("Employee Name", "employee_name"),
            compare("Employee Code", "employee_code"),
            compare("Position", "position"),
            compare("Department", "department"),
        ];
        if (action === "Assigned" || action === "Returned") {
            employeeComparison.push(
                compare("Assigned On", "assigned_at"),
                compare("Assigned For", "assign_for"),
                [
                    "Return Due",
                    before?.to_date_never === true ? "No end date" : recordedValue(before, "to_date"),
                    metadata.to_date_never === true ? "No end date" : recordedValue(metadata, "to_date"),
                ],
            );
        }
        const comparison = ASSET_COMPARISON_FIELDS.map(([label, key]): AssetHistoryComparison => {
            if (transfer && !source && key === "asset_branch_name")
                return [label, recordedValue(metadata, "from_branch_name"), recordedValue(metadata, "to_branch_name")];
            if (transfer && !source && key === "site")
                return [label, recordedValue(metadata, "from_site"), recordedValue(metadata, "to_site")];
            const snapshotKey = transfer && key === "asset_branch_name" ? "to_branch_name" : transfer && key === "site" ? "to_site" : key;
            if (key === "branch_model")
                return [label, recordedValue(before, key) || recordedValue(before, "asset_name"), recordedValue(metadata, key) || recordedValue(metadata, "asset_name")];
            return compare(label, snapshotKey);
        });
        if (action === "Returned" && !source) {
            const assignNote = recordedValue(metadata, "assign_note");
            comparison.unshift(["Assignment / Return Condition", assignNote === undefined ? linkedAssignment?.verificationNotes : assignNote, recordedValue(metadata, "return_note")]);
        } else if (action === "Assigned" || action === "Returned") {
            comparison.unshift(action === "Assigned" ? compare("Assign Condition", "assign_note") : compare("Return Condition", "return_note"));
        }
        const remark = event.action === "Record Deleted" ? event.description || "" : field("remark", event.description || "");
        const remarkComparison = compare("Remark", "remark");
        if (event.action === "Record Deleted" || remarkComparison[2] === undefined) {
            remarkComparison[2] = remark || undefined;
        }
        return {
            id: event.id,
            date: lifecycle ? field("effective_date") || assignmentDate || auditDate : auditDate,
            timestamp: event.created_at,
            effectiveDate: field("effective_date"),
            action: event.action,
            category,
            categoryType: field("asset_category_type", categoryType),
            name: field("asset_name", asset?.name || ""),
            tag: field("asset_tag", asset?.asset_tag || ""),
            serialNumber: field("serial_number", asset?.serial_number || ""),
            condition: field("condition", asset?.condition || ""),
            site: transfer ? field('to_site', field('site', asset?.site || '')) : field('site', asset?.site || ''),
            businessUnit: transfer ? field('to_branch_name', field('asset_branch_name', asset?.branches?.name || '')) : field('asset_branch_name', asset?.branches?.name || ''),
            brand: field('brand', asset?.brand || ''),
            model: field('branch_model', field('asset_name', asset?.branch_model || asset?.name || '')),
            useFor: field('use_for', asset?.use_for || ''),
            specs: field('specs', asset?.specs || ''),
            accessory: field('accessory', asset?.description || ''),
            conditionNotes: field('condition_notes', asset?.condition_notes || ''),
            photoUrl: field('photo_url', asset?.photo_url || ''),
            transferFrom: transfer ? location('from') : '',
            transferTo: transfer ? location('to') : '',
            assignCondition: field('assign_note', action === 'Returned' ? linkedAssignment?.verificationNotes || '' : ''),
            returnCondition: field('return_note'),
            attachments: parseRecordAttachments(metadata.attachments),
            assignAttachments: action === 'Returned' ? linkedAssignment?.attachments || [] : [],
            remark,
            actor: event.actor_name || "",
            verificationNotes: action === 'Returned' ? field('return_note') : field('assign_note'),
            // Saved name, unless the employee now has an explicit display name (as the Leave form shows).
            employee:
                employeeMap.get(field("employee_id"))?.display_name?.replace(/\s+/g, " ").trim() ||
                field("employee_name"),
            description: event.description || "",
            assetId: source?.entity_id || event.entity_id,
            employeeCode: field("employee_code"),
            department: field("department"),
            position: field("position"),
            assignedDate: field("assigned_at").slice(0, 10),
            assignFor: field("assign_for"),
            toDate: field("to_date").slice(0, 10),
            toDateNever: metadata.to_date_never === true,
            comparison,
            employeeComparison,
            remarkComparison,
        };
    });
}
