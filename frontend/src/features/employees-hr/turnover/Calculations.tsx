import { useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { useUiText } from "@/hooks/useUiText";
import type { Metric, ReportView, ShowDetails } from "./report";

type Props = {
  view: ReportView;
  onDetails: ShowDetails;
};

// Each metric must have a translated explanation, including zero-headcount results.
const rules = {
  opening: "Joined before the first day and had no exit before that day.",
  closing:
    "Beginning active + new joins − exits + transfers in − transfers out.",
  joins:
    "Joined during the period, including employees who also left during it.",
  exits:
    "The last working day falls within the period. All exit types count. Cancelled exits are excluded.",
  incoming:
    "Each applied transfer from another branch counts on its effective date.",
  outgoing:
    "Each applied transfer to another branch counts on its effective date. Transfers within a branch do not count.",
  average: "(Beginning active + ending active) ÷ 2.",
  rate: "Total exits ÷ average headcount × 100. A zero average gives N/A. The overall rate uses combined counts.",
} satisfies Record<Metric, string>;

type Group = ReportView["groups"][number];

// Both columns use the same operands and results as the main report.
function Equation({ group, row, onDetails }: ResultProps) {
  const t = useUiText();
  const cells = group.cells;
  const { opening, closing, joins, exits, incoming, outgoing, average } = cells;
  switch (row.key) {
    case "closing":
      return `${opening.value} + ${joins.value} − ${exits.value} + ${incoming.value} − ${outgoing.value} = `;
    case "average":
      return `(${opening.value} + ${closing.value}) ÷ 2 = `;
    case "rate":
      if (average.value === 0) return null;
      return (
        <>
          <button
            className="underline underline-offset-4 disabled:no-underline"
            disabled={!exits.entries.length}
            aria-label={t("Total Exit") + " · " + group.name}
            onClick={() =>
              onDetails({
                title: t("Total Exit") + " · " + group.name,
                entries: exits.entries,
              })
            }
          >
            {exits.value}
          </button>
          {` ÷ ${average.value} × 100 = `}
        </>
      );
    default:
      return null;
  }
}

type ResultProps = {
  group: Group;
  row: ReportView["rows"][number];
  onDetails: ShowDetails;
};

function CalculationResult({ group, row, onDetails }: ResultProps) {
  const { value, entries } = group.cells[row.key];
  const title = row.label + " · " + group.name;

  return (
    <dd className="flex flex-wrap justify-between gap-x-2 font-medium text-foreground lg:block lg:text-right">
      <span className="text-xs text-muted-foreground lg:hidden">
        {group.name}
      </span>
      <span>
        <Equation group={group} row={row} onDetails={onDetails} />
        {entries.length ? (
          <button
            className="font-semibold text-primary underline underline-offset-4"
            aria-label={title + " (" + value + ")"}
            onClick={() => onDetails({ title, entries })}
          >
            {value}
          </button>
        ) : (
          <strong className="text-primary">{value}</strong>
        )}
      </span>
    </dd>
  );
}

export function Calculations({ view, onDetails }: Props) {
  const t = useUiText();
  const { summary, groups, rows, period } = view;
  // The example is local to this panel. It never changes the report or the exports.
  const [exampleId, setExampleId] = useState("");
  const branches = groups.filter((group) => group.id !== "total");
  const example =
    branches.find((group) => group.id === exampleId) ?? branches[0];
  const compare = branches.length > 1;
  const grid = compare
    ? "lg:grid-cols-[1fr_1.6fr_minmax(13rem,1fr)_minmax(13rem,1fr)]"
    : "lg:grid-cols-[1fr_2fr_minmax(14rem,1fr)]";

  return (
    <details className="text-sm text-muted-foreground tabular-nums">
      <summary className="w-fit cursor-pointer font-medium text-primary">
        {t("How each row is calculated")}
      </summary>
      <div className="mt-3 rounded-xl border bg-card">
        <div
          className={
            "grid items-center gap-3 rounded-t-xl bg-muted px-4 py-3 " + grid
          }
        >
          <span className="lg:col-span-2">{period}</span>
          {compare && (
            <div className="min-w-0">
              <label
                htmlFor="turnover-example"
                className="mb-1 block text-xs font-medium lg:text-right"
              >
                {t("Branch example")}
              </label>
              <Select value={example.id} onValueChange={setExampleId}>
                <SelectTrigger id="turnover-example" className="rounded-lg">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="w-[var(--radix-select-trigger-width)]">
                  {branches.map((branch) => (
                    <SelectItem key={branch.id} value={branch.id}>
                      {branch.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <strong className="text-foreground lg:text-right">
            {summary.name}
          </strong>
        </div>
        <dl className="divide-y px-4">
          {rows.map((row) => (
            <div
              key={row.key}
              className={"grid gap-2 py-3 lg:items-center lg:gap-3 " + grid}
            >
              <dt className="font-medium text-foreground">{row.label}</dt>
              <dd>{t(rules[row.key])}</dd>
              {compare && (
                <CalculationResult
                  group={example}
                  row={row}
                  onDetails={onDetails}
                />
              )}
              <CalculationResult
                group={summary}
                row={row}
                onDetails={onDetails}
              />
            </div>
          ))}
        </dl>
        <p className="border-t px-4 py-3 text-xs leading-relaxed">
          {t(
            "The period runs from the first day through month-end or today in Cambodia, whichever comes first. Deleted employees and inactive employees without a dated exit are excluded.",
          )}
        </p>
      </div>
    </details>
  );
}
