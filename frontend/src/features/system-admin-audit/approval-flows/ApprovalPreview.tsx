import { useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { useUiText } from "@/hooks/useUiText";
import { Button } from "@/shared/components/ui/button";
import { ApproversCardsView } from "@/features/leave-holidays/leave/components/form/ApproversCardsView";
import { ApproversTableView } from "@/features/leave-holidays/leave/components/form/ApproversTableView";
import type { ComponentProps } from "react";
import { loadPreview, pendingPreview, readCachedPreview } from "./approvalPreviewCache";
import { expandApprovalDisplaySteps, reviewerTypeLabels, type ApprovalModule, type ApprovalPreviewData } from "./api";

/** "Approvers Info" section that shows approval steps as a table or as cards. */
export function ApprovalPreviewViews({ steps, name }: Readonly<{
  steps: ComponentProps<typeof ApproversTableView>["steps"]; name?: string;
}>) {
  const $ui = useUiText();
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches,
  );
  const [view, setView] = useState<"table" | "cards">(isMobile ? "cards" : "table");
  useEffect(() => {
    const query = window.matchMedia("(max-width: 767px)");
    const onChange = (event: MediaQueryListEvent) => {
      setIsMobile(event.matches);
      setView(event.matches ? "cards" : "table");
    };
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  return <section aria-label={$ui("Approvers Info")} className="space-y-4">
    <h2 className="text-sm font-bold uppercase tracking-wider text-[#0077b6] dark:text-sky-400">{$ui("Approvers Info")}</h2>
    <div className="flex flex-wrap items-center gap-2">
      {name && <p className="text-xs font-semibold text-muted-foreground">{name}</p>}
      {!isMobile && (
        <div className="ml-auto inline-flex items-center gap-1 rounded-lg border border-border bg-muted p-0.5">
          {([
            ["table", "Table", "ri-table-line"],
            ["cards", "Cards", "ri-layout-grid-line"],
          ] as const).map(([value, label, icon]) => (
            <button key={value} type="button" aria-pressed={view === value} onClick={() => setView(value)}
              className={`flex items-center gap-1 rounded px-2 py-0.5 text-[10.5px] font-semibold ${view === value ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
              <i className={`${icon} text-xs`} aria-hidden="true" />{$ui(label)}
            </button>
          ))}
        </div>
      )}
    </div>
    {isMobile || view === "cards" ? <ApproversCardsView steps={steps} notificationPreview /> : <ApproversTableView steps={steps} showFirstCondition />}
  </section>;
}

/** Loads the approval flow a new request would use and shows it; renders `children` when no global flow applies. */
export function ApprovalPreview({ module, employeeId, leaveDays, initialFlow, allowRetry, onReady, children }: Readonly<{
  module: ApprovalModule; employeeId: string; leaveDays?: number; children: ReactElement; onReady?: (employeeId: string) => void;
  initialFlow?: ApprovalPreviewData | null;
  allowRetry?: boolean;
}>) {
  const $ui = useUiText();
  const subject = `${module}:${employeeId}`;
  const key = `${subject}:${leaveDays ?? ""}`;
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{ subject: string; key: string; flow?: ApprovalPreviewData | null; error?: string }>(
    initialFlow === undefined ? undefined : { subject, key, flow: initialFlow }
  );
  const cached = useMemo(
    () => initialFlow === undefined && employeeId ? readCachedPreview(module, employeeId) : undefined,
    [initialFlow, module, employeeId],
  );
  const result = loaded?.subject === subject ? loaded : cached === undefined ? undefined : { subject, key, flow: cached, error: undefined };
  const liveSubject = useRef("");
  const lastRequest = useRef(0);
  const lastApplied = useRef(0);
  useEffect(() => {
    liveSubject.current = subject;
    return () => { liveSubject.current = ""; };
  }, [subject]);
  useEffect(() => {
    if (!employeeId) return;
    if (initialFlow !== undefined) {
      onReady?.(initialFlow ? employeeId : "");
      return;
    }
    pendingPreview(module, employeeId)?.then(flow => {
      if (liveSubject.current === subject) setLoaded(current => current?.subject === subject ? current : { subject, key, flow });
    }).catch(() => undefined);
    const start = setTimeout(() => {
      const request = ++lastRequest.current;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      loadPreview(module, employeeId, leaveDays, controller.signal)
        .then(flow => {
          if (liveSubject.current !== subject || request < lastApplied.current) return;
          lastApplied.current = request;
          setLoaded({ subject, key, flow });
          onReady?.(flow ? employeeId : "");
        })
        .catch((cause: Error) => {
          if (liveSubject.current === subject && request === lastRequest.current) setLoaded({ subject, key, error: cause.message });
        })
        .finally(() => clearTimeout(timer));
    }, 0);
    return () => clearTimeout(start);
  }, [subject, key, module, employeeId, leaveDays, initialFlow, onReady, attempt]);

  if (!employeeId) return children;
  if (!result || (result.error && result.key !== key)) return <p role="status" className="text-sm text-muted-foreground">{$ui("Loading approver...")}</p>;
  if (result.error) return (
    <p role="alert" className="text-sm text-destructive">
      {result.error}
      {allowRetry && <Button type="button" className="ml-3" variant="outline" onClick={() => {
        setLoaded(undefined);
        setAttempt(value => value + 1);
      }}>{$ui("Retry")}</Button>}
    </p>
  );
  if (!result.flow) return children;
  const steps = result.flow.reviewerRows?.map((row, index) => ({
    id: `${row.number}-${index}`,
    approvalCondition: row.mode,
    flowTitle: row.title || $ui(row.mode === "CC" ? "Notified to" : "Approved by"),
    flowType: $ui(reviewerTypeLabels[row.type]),
    description: row.people.map(person => person.name).join(", "),
    position: row.people.length === 1 ? row.people[0].position : undefined,
  })) ?? expandApprovalDisplaySteps(result.flow.stages).map(row => ({
    id: String(row.step),
    approvalCondition: row.mode,
    flowTitle: $ui(row.mode === "CC" ? "Notified to" : "Approved by"),
    flowType: "—",
    description: row.reviewers.join(", "),
  }));
  const preview = <ApprovalPreviewViews steps={steps} name={result.flow.name} />;
  return module === "leave" || module === "overtime"
    ? <div className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6">{preview}</div>
    : preview;
}
