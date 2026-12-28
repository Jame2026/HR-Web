import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import { ChevronDown, Download, FileSpreadsheet, FileText } from "lucide-react";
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
  { key: "pdf", label: "PDF Document", hint: ".pdf", icon: FileText, color: "text-rose-500" },
  { key: "xlsx", label: "Excel Spreadsheet", hint: ".xlsx", icon: FileSpreadsheet, color: "text-emerald-600" },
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
          className="group h-10 gap-2 rounded-[8px] text-sm font-medium"
          title={$ui("Export {{count}} records", { count: requests.length })}
        >
          <Download className="size-4 text-primary" strokeWidth={1.5} aria-hidden />
          <span>{$ui("Export")}</span>
          <ChevronDown className="size-4 text-muted-foreground transition-transform duration-150 group-data-[state=open]:rotate-180" strokeWidth={1.5} aria-hidden />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={6}
        className="w-48 rounded-[8px] border-border bg-white py-1 text-xs shadow-lg"
      >
        <DropdownMenuLabel className="flex items-center justify-between border-b border-border px-3 py-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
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
              <option.icon className={`size-4 ${option.color}`} strokeWidth={1.5} aria-hidden />
              <span className="flex-1">{$ui(option.label)}</span>
              <span className="text-[10px] text-muted-foreground">{option.hint}</span>
            </DropdownMenuItem>
          ))}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
});
