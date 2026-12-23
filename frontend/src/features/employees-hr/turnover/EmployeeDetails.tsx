import { useUiText } from "@/hooks/useUiText";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/components/ui/dialog";
import { formatDateDMY } from "../warnings/utils/formatters";
import type { Details, Entry } from "./report";

type Props = {
    details: Details;
    period: string;
    onClose: () => void;
};

// Pay columns stay centered; the name, job and date columns start at the left edge.
const PAY_HEADERS = ["Salary", "Allowance", "Amount"];

function money(value: string | null, currency?: string | null) {
    return value == null ? "—" : [value, currency].filter(Boolean).join(" ");
}

// Fill the page area and center there, so the wide table does not cover the sidebar.
const besideSidebar =
    "md:left-[calc(50%+var(--sidebar-width,280px)/2)] md:w-[calc(100vw-var(--sidebar-width,280px)-3rem)] ";

// Round close button without a focus ring; keyboard focus shows the hover background instead.
const closeButton =
    "[&>button]:flex [&>button]:size-9 [&>button]:min-h-0 [&>button]:items-center [&>button]:justify-center [&>button]:rounded-full [&>button]:p-0 " +
    "[&>button:focus]:ring-0 [&>button:hover]:bg-muted [&>button:focus-visible]:bg-muted";

export function EmployeeDetails({ details, period, onClose }: Props) {
    const t = useUiText();
    const { metric, entries } = details;
    const isTransfer = metric === "incoming" || metric === "outgoing";
    const eventLabel =
        metric === "exits"
            ? "Last Working Day"
            : isTransfer
              ? "Effective Date"
              : null;
    const showPay = entries.some((item) => item.profile?.pay);
    const headers = ["Full Name", "Position", "Department", "Division", "Site"];
    if (isTransfer) headers.push("BU Transfer");
    headers.push("Join Date");
    if (eventLabel) headers.push(eventLabel);
    if (showPay) headers.push(...PAY_HEADERS);

    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DialogContent
                className={
                    "w-[96vw] max-w-[1600px] grid-cols-[minmax(0,1fr)] p-4 sm:p-6 " +
                    besideSidebar +
                    closeButton
                }
            >
                <DialogTitle className="pr-8">{details.title}</DialogTitle>
                <DialogDescription>
                    {period} · {entries.length}
                </DialogDescription>
                <div className="max-h-[60vh] overflow-auto rounded-lg border">
                    <table className="w-full text-left text-sm tabular-nums">
                        <thead className="sidebar-selection-colors sticky top-0">
                            <tr>
                                {headers.map((label) => (
                                    <th
                                        key={label}
                                        scope="col"
                                        className={`whitespace-nowrap px-3 py-3 font-semibold ${PAY_HEADERS.includes(label) ? "text-center" : "text-left"}`}
                                    >
                                        {t(label)}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {entries.map((item, index) => (
                                <tr key={index} className="bg-card hover:bg-muted/50 [&>td]:px-3 [&>td]:py-3">
                                    <th scope="row" className="min-w-44 whitespace-nowrap px-3 py-3 text-left font-medium">
                                        {item.name || t("Restricted")}
                                        {item.name && item.isNewJoin && !item.isTransferIn && (
                                            <span className="ml-2 inline-block rounded-full bg-gray-200 px-2 py-0.5 text-xs font-normal text-gray-700 dark:bg-gray-700 dark:text-gray-100">
                                                {t("New")}
                                            </span>
                                        )}
                                        {item.name && item.isTransferIn && (
                                            <span className="sidebar-selection-colors ml-2 inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-normal">
                                                {t("Transfer In")}
                                            </span>
                                        )}
                                        {item.exitType && (
                                            <span className="block text-xs text-muted-foreground">
                                                {t("Exit Type")} · {item.exitType.replace(/_/g, " ")}
                                            </span>
                                        )}
                                    </th>
                                    <td>{item.profile?.position || "—"}</td>
                                    <td>{item.profile?.department || "—"}</td>
                                    <td>{item.profile?.division || "—"}</td>
                                    <td>{item.profile?.site || "—"}</td>
                                    {isTransfer && <TransferCell item={item} />}
                                    <td className="whitespace-nowrap">
                                        {formatDateDMY(item.profile?.joinDate ?? (metric === "joins" ? item.date : null))}
                                    </td>
                                    {eventLabel && <td className="whitespace-nowrap">{formatDateDMY(item.date)}</td>}
                                    {showPay && <PayCells item={item} />}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </DialogContent>
        </Dialog>
    );
}

// The original branch sits above the new one, joined by an arrow. Restricted entries have neither.
function TransferCell({ item }: { item: Entry }) {
    const t = useUiText();
    if (!item.fromBranch || !item.toBranch) return <td>—</td>;
    return (
        <td className="whitespace-nowrap">
            <span className="sr-only">{t("From BU")}: </span>
            <span className="text-muted-foreground">{t(item.fromBranch)}</span>
            <i aria-hidden="true" className="ri-arrow-down-line block leading-5 text-primary" />
            <span className="sr-only">{t("To BU")}: </span>
            <span className="font-medium">{t(item.toBranch)}</span>
        </td>
    );
}

// A combined report may include employees outside the viewer’s payroll scope.
function PayCells({ item }: { item: Entry }) {
    const t = useUiText();
    const pay = item.profile?.pay;
    if (!pay)
        return (
            <td colSpan={3} className="text-center text-muted-foreground">
                {t("Restricted")}
            </td>
        );
    return (
        <>
            <td className="whitespace-nowrap text-center">{money(pay.salary, pay.currency)}</td>
            <td className="text-center">{pay.allowance ?? "—"}</td>
            <td className="whitespace-nowrap text-center font-medium">{money(pay.amount, pay.currency)}</td>
        </>
    );
}
