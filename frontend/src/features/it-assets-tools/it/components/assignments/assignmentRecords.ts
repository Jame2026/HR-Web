import { formatAssetDate } from '../../assetDates';
import { normalizeAssetNoteFields } from '../../assetRecordNotes';
import type { AssetHistoryEvent, AssetRecordAttachment, Employee, ITAsset } from "../../types";
import { parseRecordAttachments } from './assignmentAttachments';
import { getAssetTransfers, getEffectiveAssetLocation } from '../movement/assetTransferLocation';

export type AssignmentTab = "Assigned" | "Returned";
export interface AssignmentRecord {
    assetSnapshot?: AssetHistoryEvent['metadata'];
    id: string;
    sourceId?: string;
    revision: string;
    kind: AssignmentTab;
    assignmentId?: string;
    assetId: string;
    assetName: string;
    assetTag: string;
    category: string;
    employeeId: string;
    employeeName: string;
    employeeCode: string;
    department: string;
    employeeBusinessUnit?: string;
    position: string;
    employmentType: string;
    contractType: string;
    joinDate: string;
    avatarUrl: string | null;
    site: string;
    assignedDate: string;
    assignFor?: string;
    toDateNever?: boolean;
    toDate?: string;
    date: string;
    remark: string;
    verificationNotes?: string;
    assignCondition?: string;
    attachments?: AssetRecordAttachment[];
    assignAttachments?: AssetRecordAttachment[];
    condition: string;
    status: "Assigned" | "Returned" | "Unknown";
    currentAsset?: ITAsset;
    deleted: boolean;
}

/** Use today's location for active assignments and the effective return-date location for returned assets. */
export function getAssignmentAssetLocation(record: AssignmentRecord, asset: ITAsset | undefined, history: AssetHistoryEvent[], today: string) {
    const isCurrent = record.status === 'Assigned';
    const date = isCurrent ? today : record.kind === 'Returned' ? record.date.slice(0, 10) : '';
    if (asset && date) {
        const transfers = getAssetTransfers(history.filter(event => event.entity_id === asset.id), history);
        const location = getEffectiveAssetLocation(asset, transfers, date);
        if (isCurrent || location.branchId !== asset.branch_id || location.site !== asset.site) {
            return {
                businessUnit: location.branchName || (location.branchId === asset.branch_id ? asset.branches?.name : '') || '',
                location: location.site || '',
            };
        }
    }
    return {
        businessUnit: record.assetSnapshot?.asset_branch_name || asset?.branches?.name || '',
        location: record.site || asset?.site || '',
    };
}

export function buildAssignmentRecords(
    assets: ITAsset[],
    history: AssetHistoryEvent[],
    employees: Employee[],
): AssignmentRecord[] {
    const sources = history.filter((event) => event.action === "Assigned" || event.action === "Returned");
    // Returns replaced by an edit (reverted) no longer close their assignment cycle.
    const revertedIds = new Set(
        history
            .filter((event) => event.action === "Record Deleted" && event.metadata?.reverted === true)
            .map((event) => event.metadata.record_id as string),
    );
    const records: AssignmentRecord[] = sources.map((source) => {
        let metadata = normalizeAssetNoteFields(source.metadata);
        let revision = source.id;
        let deleted = false;
        const seen = new Set<string>();
        while (!seen.has(revision)) {
            seen.add(revision);
            const change = history.find(
                (event) =>
                    event.metadata?.record_id === source.id &&
                    event.metadata.previous_revision === revision &&
                    ["Record Updated", "Record Deleted"].includes(event.action),
            );
            if (!change) break;
            revision = change.id;
            deleted = change.action === "Record Deleted";
            metadata = { ...metadata, ...normalizeAssetNoteFields(change.metadata) };
        }
        if (source.assignment_record) {
            const cycle = source.assignment_record;
            if (cycle.assignment_id) metadata.assignment_id = cycle.assignment_id;
            if (cycle.assigned_at !== undefined) metadata.assigned_at = cycle.assigned_at;
            if (cycle.effective_date) metadata.effective_date = cycle.effective_date;
            const noteKey = source.action === 'Returned' ? 'return_note' : 'assign_note';
            metadata[noteKey] = cycle[noteKey];
            if (source.action === 'Returned' && Object.hasOwn(cycle, 'assign_note')) metadata.assign_note = cycle.assign_note;
        }
        const employee = employees.find((item) => item.id === metadata.employee_id);
        const asset = assets.find((item) => item.id === source.entity_id);
        const returned =
            source.action === "Assigned" &&
            !!metadata.assignment_id &&
            sources.some(
                (event) =>
                    event.action === "Returned" &&
                    !revertedIds.has(event.id) &&
                    (event.assignment_record?.assignment_id || event.metadata?.assignment_id) === metadata.assignment_id,
            );
        const currentAsset =
            source.action === "Assigned" && !returned && asset?.employee_id === metadata.employee_id
                ? asset
                : undefined;
        return {
            assetSnapshot: metadata,
            id: source.id,
            sourceId: source.id,
            revision,
            kind: source.action as AssignmentTab,
            assignmentId: metadata.assignment_id,
            assetId: source.entity_id,
            assetName: metadata.asset_name || asset?.name || "—",
            assetTag: metadata.asset_tag || asset?.asset_tag || "—",
            category: metadata.asset_category || asset?.category || "",
            employeeId: metadata.employee_id || "",
            // Records keep their saved name; only an explicit display name (as the Leave form shows) replaces it.
            employeeName:
                employee?.display_name?.replace(/\s+/g, " ").trim() ||
                metadata.employee_name ||
                personName(employee) ||
                "—",
            employeeCode: metadata.employee_code || employee?.employee_code || "",
            department: metadata.department || employee?.department || "",
            employeeBusinessUnit: Object.hasOwn(metadata, 'employee_branch_name')
                ? metadata.employee_branch_name || ''
                : employee?.branches?.name || '',
            position: metadata.position || employee?.position || "",
            employmentType: metadata.employment_type || employee?.employment_type || "",
            contractType: metadata.contract_type || employee?.contract_type || "",
            joinDate: metadata.join_date || employee?.join_date || "",
            avatarUrl: metadata.avatar_url || employee?.avatar_url || null,
            site: metadata.site || asset?.site || "",
            assignedDate: metadata.assigned_at?.slice(0, 10) || "",
            assignFor: metadata.assign_for || undefined,
            toDateNever: metadata.to_date_never ?? undefined,
            toDate: metadata.to_date || undefined,
            date:
                metadata.effective_date ||
                (source.action === "Assigned" ? metadata.assigned_at?.slice(0, 10) : "") ||
                source.created_at.slice(0, 10),
            remark: metadata.remark || "",
            verificationNotes: (source.action === 'Returned' ? metadata.return_note : metadata.assign_note) || '',
            assignCondition: metadata.assign_note ?? undefined,
            attachments: parseRecordAttachments(metadata.attachments),
            condition: metadata.condition || "",
            status:
                source.action === "Returned"
                    ? "Returned"
                    : returned
                      ? "Returned"
                      : currentAsset
                        ? "Assigned"
                        : "Unknown",
            currentAsset,
            deleted,
        } satisfies AssignmentRecord;
    });
    for (const record of records) {
        if (record.kind === 'Returned' && record.assignmentId) {
            const linked = records.find(item => item.kind === 'Assigned' &&
                item.assignmentId === record.assignmentId && item.assetId === record.assetId &&
                item.employeeId === record.employeeId);
            if (record.assignCondition === undefined) record.assignCondition = linked?.verificationNotes;
            if (linked?.attachments?.length) record.assignAttachments = linked.attachments;
        }
        if (record.kind === "Assigned") record.assignedDate = record.date;
        else if (record.assignmentId)
            record.assignedDate =
                records.find((item) => item.kind === "Assigned" && item.assignmentId === record.assignmentId)?.date ||
                record.assignedDate;
    }
    for (const asset of assets.filter((item) => item.employee_id)) {
        if (records.some((record) => record.currentAsset?.id === asset.id)) continue;
        const employee = employees.find((item) => item.id === asset.employee_id);
        records.push({
            id: `current-${asset.id}`,
            revision: "",
            kind: "Assigned",
            assetId: asset.id,
            assetName: asset.name,
            assetTag: asset.asset_tag,
            category: asset.category || "",
            employeeId: asset.employee_id!,
            employeeName: personName(employee) || personName(asset.employees) || "—",
            employeeCode: employee?.employee_code || "",
            department: employee?.department || asset.employees?.department || "",
            employeeBusinessUnit: employee?.branches?.name || '',
            position: employee?.position || "",
            employmentType: employee?.employment_type || "",
            contractType: employee?.contract_type || "",
            joinDate: employee?.join_date || "",
            avatarUrl: employee?.avatar_url || asset.employees?.avatar_url || null,
            site: asset.site || "",
            assignedDate: "",
            date: "",
            remark: asset.description || "",
            condition: asset.condition || "",
            status: "Assigned",
            currentAsset: asset,
            deleted: false,
        });
    }
    return records
        .filter((record) => !record.deleted)
        .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
}

export function latestAssetLifecycleDates(history: AssetHistoryEvent[]) {
    const assigned = new Map<string, string>();
    const returned = new Map<string, string>();
    for (const { kind, assetId, date } of buildAssignmentRecords([], history, [])) {
        const dates = kind === "Assigned" ? assigned : returned;
        if (!dates.has(assetId)) dates.set(assetId, date);
    }
    // Latest repair start ("Maintenance" event) per asset.
    const repair = new Map<string, string>();
    for (const event of history) {
        if (event.action !== "Maintenance") continue;
        const date = event.metadata?.effective_date || event.created_at.slice(0, 10);
        const current = repair.get(event.entity_id);
        if (!current || date > current) repair.set(event.entity_id, date);
    }
    return { assigned, returned, repair };
}

export function formatRecordDate(date: string) {
    return formatAssetDate(date);
}

/** Only employed staff can receive new assets; onboarding staff are not eligible yet. */
export function canReceiveAssets(employee: Pick<Employee, "status">) {
    return employee.status === "active";
}

/** Name shown in pickers and cards: display name first (as the Leave form does), then "Last First". */
export function employeeDisplayName(employee: Pick<Employee, "first_name" | "last_name" | "display_name">) {
    return personName(employee);
}

/**
 * Person name as shown across HR (Leave form): display name first, then "Last First".
 * Lives here (no runtime imports) so this module stays self-contained; itUtils re-exports it.
 */
export function personName(person?: { first_name?: string | null; last_name?: string | null; display_name?: string | null } | null): string {
    if (!person) return "";
    const display = person.display_name?.replace(/\s+/g, " ").trim();
    return display || `${person.last_name ?? ""} ${person.first_name ?? ""}`.replace(/\s+/g, " ").trim();
}

/** Picker option: display name as the label; the legal name stays searchable in the sub-label. */
export function employeePickerOption(employee: Employee, designation: string) {
    const legal = `${employee.last_name ?? ""} ${employee.first_name ?? ""}`.replace(/\s+/g, " ").trim();
    const label = employeeDisplayName(employee);
    return {
        value: employee.id,
        label,
        sublabel: [employee.employee_code, legal !== label ? legal : "", employee.department, designation]
            .filter(Boolean)
            .join(" · "),
    };
}
