import type { ReactNode } from "react";
import { useUiText } from "@/hooks/useUiText";
import { formatEmployeeDesignation } from "@/shared/lib/employeeName";
import type { Employee } from "../../types";
import { employeeDisplayName } from "./assignmentRecords";

/* Layout pieces for the assign/return forms, styled after the Leave form (Create Leave). */

/** Shared input look used by the Leave form fields. */
export const formField =
    "h-9 w-full rounded-[6px] border border-slate-200 bg-white px-3 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:bg-muted dark:border-border dark:bg-background";
export const formTextarea =
    "w-full rounded-[6px] border border-slate-200 bg-white px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:bg-muted dark:border-border dark:bg-background";

export function AssignmentFormHeader({ title, onBack, disabled, headingRef }: {
    title: string;
    onBack: () => void;
    disabled?: boolean;
    headingRef?: React.Ref<HTMLHeadingElement>;
}) {
    const $ui = useUiText();
    return (
        <div className="flex items-center justify-between gap-4 border-b border-border pb-2.5">
            <h2 ref={headingRef} tabIndex={headingRef ? -1 : undefined} className="min-w-0 text-base font-bold tracking-tight text-foreground outline-none sm:text-lg">
                {$ui(title)}
            </h2>
            <button
                type="button"
                disabled={disabled}
                onClick={onBack}
                className="inline-flex shrink-0 items-center gap-1.5 rounded border border-input bg-muted px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-slate-200 disabled:opacity-50 dark:bg-slate-800 dark:hover:bg-slate-700"
            >
                <i className="ri-arrow-left-s-line text-sm" aria-hidden="true" />
                <span>{$ui("Back")}</span>
            </button>
        </div>
    );
}

export function AssignmentFormSection({ title, id, children, headerExtra }: {
    title: string;
    id: string;
    children: ReactNode;
    headerExtra?: ReactNode;
}) {
    const $ui = useUiText();
    return (
        <section aria-labelledby={id} className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-border dark:bg-card sm:p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                <h3 id={id} className="text-sm font-bold uppercase tracking-wider text-primary">{$ui(title)}</h3>
                {headerExtra}
            </div>
            {children}
        </section>
    );
}

/** Bold label on the left (fixed width), control on the right; stacks on phones. */
export function AssignmentFieldRow({ label, htmlFor, required, children, alignTop }: {
    label: string;
    htmlFor?: string;
    required?: boolean;
    children: ReactNode;
    alignTop?: boolean;
}) {
    const $ui = useUiText();
    const Label = htmlFor ? "label" : "span";
    return (
        <div className={`flex flex-col gap-[6px] sm:flex-row ${alignTop ? "sm:items-start" : "sm:items-center"}`}>
            <Label
                {...(htmlFor ? { htmlFor } : {})}
                className={`flex shrink-0 items-center text-left text-sm font-semibold text-slate-800 dark:text-slate-200 sm:w-52 ${alignTop ? "sm:pt-2" : ""}`}
            >
                <span>{$ui(label)}</span>
                {required && <span className="ml-1 font-bold text-red-500">*</span>}
            </Label>
            <div className="min-w-0 flex-1">{children}</div>
        </div>
    );
}

/** Selected employee summary, matching the Leave form's employee card. */
export function AssignmentEmployeeCard({ employee }: { employee: Employee }) {
    const $ui = useUiText();
    const name = employeeDisplayName(employee);
    const initials = name.split(/\s+/).map((word) => word[0]).slice(0, 2).join("").toUpperCase();
    const item = (value: string | null | undefined, title: string) => (
        <div key={title}>
            <div className="text-xs font-semibold text-foreground">{value || "—"}</div>
            <div className="text-[11px] font-normal text-muted-foreground">{$ui(title)}</div>
        </div>
    );
    const status = employee.status ? employee.status.charAt(0).toUpperCase() + employee.status.slice(1) : "";
    return (
        <div className="mt-4 rounded-lg border border-border bg-slate-50/60 p-4 dark:bg-muted/20 sm:p-5">
            <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start sm:gap-8">
                <div className="flex shrink-0 flex-col items-center gap-2 sm:w-64 sm:border-r sm:border-border sm:pr-4">
                    <div className="flex h-32 w-32 items-center justify-center overflow-hidden rounded-full border border-border bg-muted shadow-xs sm:h-40 sm:w-40">
                        {employee.avatar_url ? (
                            <img src={employee.avatar_url} alt="" className="h-full w-full object-cover object-top" />
                        ) : (
                            <span className="text-3xl font-bold text-foreground sm:text-4xl">{initials}</span>
                        )}
                    </div>
                    {status && (
                        <span className={`mt-2.5 rounded px-3 py-0.5 text-[10px] font-bold tracking-wide text-white shadow-2xs ${employee.status === "active" ? "bg-[#10b981]" : "bg-slate-500"}`}>
                            {$ui(employee.status === "active" ? "Employed" : status)}
                        </span>
                    )}
                </div>
                <div className="w-full min-w-0 flex-1 text-left">
                    <h4 className="mb-3 text-base font-bold text-foreground">{name}</h4>
                    <div className="grid grid-cols-1 gap-x-8 gap-y-3.5 text-xs sm:grid-cols-3">
                        <div className="space-y-3">
                            {item(employee.employee_code, "Employee Code")}
                            {item(formatEmployeeDesignation(employee, "—"), "Position")}
                            {item(employee.division, "Division")}
                        </div>
                        <div className="space-y-3">
                            {item(employee.department, "Department")}
                            {item(employee.branches?.name, "Business Unit")}
                            {item(employee.supervisor_name || employee.line_manager, "Supervisor")}
                            {item(employee.head_of_department_name, "Head of Department")}
                        </div>
                        <div className="space-y-3">
                            {item(employee.site || employee.work_locations?.name, "Site")}
                            {item(employee.join_date ? employee.join_date.slice(0, 10).split("-").reverse().join("/") : "", "Joining Date")}
                            {item(employee.employment_type?.toUpperCase(), "Employee Type")}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
