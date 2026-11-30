import { readAssetImportFile } from "../../readAssetImportFile";
import { useEffect, useRef, useState } from "react";
import { toast } from "@/components/Toast";
import { useUiText } from "@/hooks/useUiText";
import { confirmAction } from "@/shared/components/ui/confirmation";

type SheetRow = Record<string, unknown>;
type NamedRecord = { id: string; name: string };

export function readAssetImportText(row: SheetRow, key: string) {
    const value = row[key];
    return typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
}

export function readAssetImportStatus(row: SheetRow): "Active" | "Inactive" {
    const status = readAssetImportText(row, "Status").toLowerCase();
    if (status && status !== "active" && status !== "inactive") throw new Error("Status must be Active or Inactive.");
    return status === "inactive" ? "Inactive" : "Active";
}

export function mapNamedAssetSetting(row: SheetRow) {
    return {
        id: crypto.randomUUID(),
        name: readAssetImportText(row, "Name"),
        remark: readAssetImportText(row, "Remark"),
        status: readAssetImportStatus(row),
    };
}

export function AssetSettingsImport<T extends NamedRecord>({ current, columns, mapRow, onSave, disabled }: {
    current: T[];
    columns: string;
    mapRow: (row: SheetRow) => T;
    onSave: (items: T[]) => Promise<boolean>;
    disabled?: boolean;
}) {
    const tx = useUiText();
    const picker = useRef<HTMLInputElement>(null);
    const mounted = useRef(false);
    const pending = useRef(false);
    const [importing, setImporting] = useState(false);
    useEffect(() => {
        mounted.current = true;
        return () => { mounted.current = false; };
    }, []);

    async function upload(file: File) {
        if (disabled || pending.current) return;
        pending.current = true;
        setImporting(true);
        try {
            if (!/\.(xlsx|csv)$/i.test(file.name) || file.size > 5 * 1024 * 1024) throw new Error(tx("Invalid file"));
            const { data } = await readAssetImportFile(await file.arrayBuffer());
            const [header = [], ...rows] = data;
            const fields = columns.split(", ");
            const headerNames = header.map((name) => String(name ?? "").trim().toLowerCase());
            const indexes = fields.map((name) => headerNames.indexOf(name.toLowerCase()));
            const values = rows.filter((row) => row.some((cell) => String(cell ?? "").trim()));
            if (indexes[0] < 0 || !values.length || current.length + values.length > 500) {
                throw new Error(tx("Invalid file") + " · " + columns);
            }
            const names = new Set(current.map((item) => item.name.toLowerCase()));
            const additions = values.map((row) => {
                const item = mapRow(Object.fromEntries(fields.map((field, i) => [field, row[indexes[i]]])));
                const name = item.name.toLowerCase();
                if (!name || names.has(name)) throw new Error(tx("Invalid file") + " · " + columns);
                names.add(name);
                return item;
            });
            if (!mounted.current || !await confirmAction(tx("Import {{value0}}", { value0: additions.length }) + "?")) return;
            if (mounted.current && await onSave([...current, ...additions])) toast(tx("Saved"), tx("Settings saved successfully."), "success");
        } catch (error) {
            if (mounted.current) toast(tx("Error"), error instanceof Error ? error.message : tx("Invalid file"), "error");
        } finally {
            pending.current = false;
            if (mounted.current) setImporting(false);
        }
    }

    return (
        <>
            <input ref={picker} type="file" hidden accept=".xlsx,.csv" onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (file) void upload(file);
            }} />
            <button type="button" disabled={disabled || importing} title={columns} onClick={() => picker.current?.click()}
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-input bg-card px-3 text-xs font-medium hover:bg-muted disabled:opacity-50">
                <i className="ri-upload-2-line" aria-hidden="true" />
                {tx(importing ? "Loading..." : "Import")}
            </button>
        </>
    );
}
