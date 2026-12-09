import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import type { PasswordResetRequest } from "../../types";
import { exportPasswordResetsXLSX } from "./exportPasswordResetsXLSX";
import { exportPasswordResetsPDF } from "./exportPasswordResetsPDF";

const OPTIONS = [
  { key: "pdf", label: "PDF Document", hint: ".pdf", icon: "ri-file-pdf-2-line", color: "text-rose-500" },
  { key: "xlsx", label: "Excel Spreadsheet", hint: ".xlsx", icon: "ri-file-excel-2-line", color: "text-emerald-600" },
] as const;

export const PasswordResetExportMenu = memo(function PasswordResetExportMenu({ requests }: { requests: PasswordResetRequest[] }) {
  const $ui = useAppUiText();
  const [open, setOpen] = useState(false);

  const runExport = (key: "pdf" | "xlsx") => {
    setOpen(false);
    if (key === "pdf") exportPasswordResetsPDF(requests);
    else exportPasswordResetsXLSX(requests);
  };

  return (
    <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-haspopup="menu"
          disabled={requests.length === 0}
          className="group gap-1.5 rounded-[8px]"
          title={$ui("Export {{count}} records", { count: requests.length })}
        >
          <i className="ri-download-line text-xs text-primary dark:text-blue-400" aria-hidden="true" />
          <span>{$ui("Export")}</span>
          <i className="ri-arrow-down-s-line text-xs text-muted-foreground transition-transform duration-150 group-data-[state=open]:rotate-180" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={6}
        className="w-48 rounded-[8px] border-border bg-white py-1 text-xs shadow-lg"
      >
        <DropdownMenuLabel className="flex items-center justify-between border-b border-border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          <span>{$ui("Export as")}</span>
          <span className="font-mono text-[10px] font-normal text-muted-foreground">{$ui("{{count}} records", { count: requests.length })}</span>
        </DropdownMenuLabel>

        <div className="py-0.5">
          {OPTIONS.map((option) => (
            <DropdownMenuItem
              key={option.key}
              onSelect={() => runExport(option.key)}
              className="flex w-full cursor-pointer items-center gap-2.5 px-3 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-accent"
            >
              <i className={`${option.icon} text-sm ${option.color}`} aria-hidden="true" />
              <span className="flex-1">{$ui(option.label)}</span>
              <span className="text-[10px] text-muted-foreground">{option.hint}</span>
            </DropdownMenuItem>
          ))}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
});
