import { useUiText } from "@/hooks/useUiText";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/components/ui/dialog";
import type { Details, Entry } from "./report";

type Props = {
    details: Details;
    period: string;
    onClose: () => void;
};

function money(value: string | null, currency?: string | null) {
    return value == null ? "—" : [value, currency].filter(Boolean).join(" ");
}

// Round close button without a focus ring; keyboard focus shows the hover background instead.
const closeButton =
    "[&>button]:flex [&>button]:size-9 [&>button]:min-h-0 [&>button]:items-center [&>button]:justify-center [&>button]:rounded-full [&>button]:p-0 " +
    "[&>button:focus]:ring-0 [&>button:hover]:bg-muted [&>button:focus-visible]:bg-muted";

export function EmployeeDetails({ details, period, onClose }: Props) {
    const t = useUiText();
    const { metric, entries } = details;
    const eventLabel =
        metric === "exits"
            ? "Last Working Day"
            : metric === "incoming" || metric === "outgoing"
              ? "Effective Date"
              : null;
    const showPay = entries.some((item) => item.profile?.pay);
    const headers = ["Full Name", "Position", "Department", "Division", "Site", "Join Date"];
    if (eventLabel) headers.push(eventLabel);
    if (showPay) headers.push("Salary", "Allowance", "Amount");

    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DialogContent
                className={
                    "w-[96vw] max-w-7xl grid-cols-[minmax(0,1fr)] p-4 sm:p-6 " +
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
                                        className="whitespace-nowrap px-3 py-3 font-semibold"
                                    >
                                        {t(label)}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {entries.map((item, index) => (
                                <tr key={index} className="bg-card hover:bg-muted/50 [&>td]:px-3 [&>td]:py-3">
                                    <th scope="row" className="min-w-44 whitespace-nowrap px-3 py-3 font-medium">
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
                                    <td className="whitespace-nowrap">
                                        {item.profile?.joinDate ?? (metric === "joins" ? item.date : "—")}
                                    </td>
                                    {eventLabel && <td className="whitespace-nowrap">{item.date}</td>}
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
            <td className="whitespace-nowrap">{money(pay.salary, pay.currency)}</td>
            <td>{pay.allowance ?? "—"}</td>
            <td className="whitespace-nowrap font-medium">{money(pay.amount, pay.currency)}</td>
        </>
    );
}
