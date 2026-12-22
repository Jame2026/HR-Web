import { useUiText } from "@/hooks/useUiText";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import type { Cell, Details, Metric, ReportView, ShowDetails } from "./report";

// On small screens let the description scroll so the fixed total leaves room for a branch.
// Its cells repeat the row background so scrolled branches stay hidden behind them.
const descriptionColumn = "sm:sticky sm:left-0 px-3 ";
const totalColumn =
  "sticky right-0 z-10 border-l font-semibold sidebar-selection-colors";

const rowColors: Partial<Record<Metric, string>> = {
  joins: "text-emerald-700 dark:text-emerald-400",
  exits: "text-destructive",
  rate: "bg-primary/10 font-bold text-primary",
};

export function ReportTable({
  view,
  onDetails,
}: {
  view: ReportView;
  onDetails: ShowDetails;
}) {
  const t = useUiText();
  const { groups, rows } = view;
  return (
    <div className="overflow-x-auto border-t">
      <table className="w-full text-center text-sm tabular-nums">
        <thead className="text-center">
          <tr className="bg-muted text-muted-foreground">
            <th
              scope="col"
              className={
                descriptionColumn +
                "bg-muted w-[clamp(9rem,16%,15rem)] min-w-36 py-3"
              }
            >
              {t("Description")}
            </th>
            {groups.map((group) => (
              <th
                key={group.id}
                scope="col"
                className={
                  "min-w-20 whitespace-normal px-2 py-3 leading-tight [overflow-wrap:anywhere] " +
                  (group.id === "total" ? totalColumn : "")
                }
              >
                {group.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ key, label, cells }) => {
            const rate = key === "rate";
            return (
              <tr key={key} className={"border-t " + (rowColors[key] ?? "")}>
                <th
                  scope="row"
                  className={
                    descriptionColumn +
                    "bg-card py-2.5 text-left whitespace-normal leading-tight " +
                    (rate
                      ? "bg-gradient-to-r from-primary/10 to-primary/10 font-bold"
                      : "font-medium text-foreground")
                  }
                >
                  {label}
                </th>
                {cells.map((cell, index) => (
                  <ReportCell
                    key={groups[index].id}
                    group={groups[index]}
                    metric={key}
                    label={label}
                    cell={cell}
                    onDetails={onDetails}
                  />
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

type CellProps = {
  group: ReportView["groups"][number];
  metric: Metric;
  label: string;
  cell: Cell;
  onDetails: ShowDetails;
};

// Only event counts have a detail list. Zeroes, averages and rates are plain text.
function ReportCell({ group, metric, label, cell, onDetails }: CellProps) {
  const { value, entries } = cell;
  const title = label + " · " + group.name;
  return (
    <td
      className={
        "whitespace-nowrap px-2 " + (group.id === "total" ? totalColumn : "")
      }
    >
      {entries.length ? (
        <button
          aria-label={title + " · " + value}
          className="min-w-7 cursor-pointer py-2 text-center underline decoration-dotted underline-offset-4 hover:decoration-solid"
          onClick={() => onDetails({ groupId: group.id, metric })}
        >
          {value}
        </button>
      ) : (
        value
      )}
    </td>
  );
}

// Restricted entries retain their date and count without revealing names or exit types.
export function EmployeeDetails({
  details,
  period,
  onClose,
}: {
  details: Details;
  period: string;
  onClose: () => void;
}) {
  const t = useUiText();
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent>
        <DialogTitle>{details.title}</DialogTitle>
        <DialogDescription>
          {period} · {details.entries.length}
        </DialogDescription>
        <ul className="max-h-[55vh] divide-y overflow-y-auto text-sm">
          {details.entries.map((item, i) => (
            <li key={i} className="flex justify-between gap-4 py-3">
              <span className="min-w-0 break-words">
                {item.name || t("Restricted")}
                {item.name && item.isNewJoin && (
                    <span className="ml-2 inline-block rounded-full bg-gray-200 px-2 py-0.5 align-middle text-xs font-normal text-gray-700 dark:bg-gray-700 dark:text-gray-100">
                        {t("New")}
                    </span>
                )}
                {item.exitType && (
                  <span className="block text-xs text-muted-foreground">
                    {t("Exit Type")} · {item.exitType.replace(/_/g, " ")}
                  </span>
                )}
              </span>
              <time className="shrink-0 text-muted-foreground">
                {item.date}
              </time>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
