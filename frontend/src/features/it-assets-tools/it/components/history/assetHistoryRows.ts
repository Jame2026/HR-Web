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
}

export function buildAssetHistoryRows(
    history: AssetHistoryEvent[],
    assets: ITAsset[],
    categories: AssetCategoryCardConfig[],
    employees: Employee[] = [],
): AssetHistoryRow[] {
    const events = new Map(history.map((event) => [event.id, event]));
    const employeeMap = new Map(employees.map((employee) => [employee.id, employee]));
    const assetMap = new Map(assets.map((asset) => [asset.id, asset]));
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
        const metadata = Object.assign({}, normalizeAssetNoteFields(source?.metadata), ...revisions.map(normalizeAssetNoteFields), normalizeAssetNoteFields(event.metadata)) as NonNullable<
            AssetHistoryEvent["metadata"]
        >;
        const asset = assetMap.get(source?.entity_id || event.entity_id);
        // Snapshot nulls remain unknown; only older events missing a field use current reference data.
        const field = (key: keyof NonNullable<AssetHistoryEvent["metadata"]>, fallback = "") => {
            if (Object.hasOwn(metadata, key)) return typeof metadata[key] === "string" ? (metadata[key] as string) : "";
            return fallback;
        };
        const category = field("asset_category", asset?.category || "");
        const categoryType = categories.find((item) => item.name === category)?.subType || "";
        const auditDate = new Date(event.created_at).toLocaleDateString("en-CA");
        const lifecycle = event.action === "Assigned" || event.action === "Returned";
        const assignmentDate =
            event.action === "Assigned" && field("assigned_at")
                ? new Date(field("assigned_at")).toLocaleDateString("en-CA")
                : "";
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
            site: field("site", asset?.site || ""),
            remark:
                event.action === "Record Deleted" ? event.description || "" : field("remark", event.description || ""),
            actor: event.actor_name || "",
            verificationNotes: field('return_note') || field('assign_note'),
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
        };
    });
}
