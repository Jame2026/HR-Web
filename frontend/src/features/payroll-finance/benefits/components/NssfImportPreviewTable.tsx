import { CheckIcon } from "@heroicons/react/24/outline";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { ImportRow } from "./nssfImportParser";

interface NssfImportPreviewTableProps {
  preview: ImportRow[];
}

export function NssfImportPreviewTable({ preview }: NssfImportPreviewTableProps) {
  const $ui = useAppUiText();
  if (preview.length === 0) return null;

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs font-bold text-foreground">{$ui("Preview —")}{preview.length}{" "}{$ui("row")}{preview.length !== 1 ? "s" : ""}{$ui("ready to import")}</p>
        <span className="text-[11px] bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-semibold inline-flex items-center gap-1"><CheckIcon className="size-3.5 shrink-0" aria-hidden="true" />{$ui("Valid")}</span>
      </div>
      <div className="overflow-x-auto border border-border rounded-xl">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-muted border-b border-border">
              <th className="px-3 py-2 text-left font-semibold text-foreground">{$ui("Emp ID")}</th>
              <th className="px-3 py-2 text-left font-semibold text-foreground">{$ui("NSSF No.")}</th>
              <th className="px-3 py-2 text-left font-semibold text-foreground">{$ui("Name (KH)")}</th>
              <th className="px-3 py-2 text-left font-semibold text-foreground">{$ui("Gender")}</th>
              <th className="px-3 py-2 text-left font-semibold text-foreground">{$ui("DOB")}</th>
              <th className="px-3 py-2 text-left font-semibold text-foreground">{$ui("Salary")}</th>
            </tr>
          </thead>
          <tbody>
            {preview.slice(0, 8).map((r, i) => (
              <tr key={i} className={i % 2 === 0 ? "bg-white" : "bg-muted"}>
                <td className="px-3 py-1.5 text-foreground font-medium">{r.id || "—"}</td>
                <td className="px-3 py-1.5 text-foreground">{r.nssf_number || "—"}</td>
                <td className="px-3 py-1.5 text-foreground">{r.kh_name || "—"}</td>
                <td className="px-3 py-1.5 text-foreground">{r.gender || "—"}</td>
                <td className="px-3 py-1.5 text-foreground">{r.date_of_birth || "—"}</td>
                <td className="px-3 py-1.5 text-foreground">{r.basic_salary ?? "—"}</td>
              </tr>
            ))}
            {preview.length > 8 && (
              <tr>
                <td colSpan={6} className="px-3 py-2 text-center text-muted-foreground text-[11px]">
                  + {preview.length - 8}{$ui("more rows")}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
