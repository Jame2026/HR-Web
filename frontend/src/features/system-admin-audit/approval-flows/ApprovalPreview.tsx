import { useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { useUiText } from "@/hooks/useUiText";
import { Button } from "@/shared/components/ui/button";
import { ApprovalProgressTable } from "./ApprovalFlowSummary";
import { loadPreview, pendingPreview, readCachedPreview } from "./approvalPreviewCache";
import type { ApprovalModule, ApprovalPreviewData } from "./api";
import type { ApprovalProgress } from "./types";

/** "Approvers Info" section that shows approval steps in the same table as the request detail view. */
export function ApprovalPreviewViews({ review }: Readonly<{ review: ApprovalProgress }>) {
  const $ui = useUiText();
  return <section aria-label={$ui("Approvers Info")} className="space-y-4">
    <h2 className="border-b border-border pb-2 text-xs font-bold uppercase tracking-wide text-[#4a91b8] dark:text-sky-400">{$ui("Approvers Info")}</h2>
    <ApprovalProgressTable review={review} showRemark />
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

  const review = useMemo<ApprovalProgress>(() => {
    const flow = result?.flow;
    const stages = flow?.stages ?? [];
    const firstStage = stages[0]?.number ?? null;
    return {
      name: flow?.name ?? "",
      status: "pending",
      currentStep: firstStage,
      openSteps: firstStage === null ? [] : [firstStage],
      stages,
      decisions: [],
      reviewerProfiles: flow?.reviewerProfiles,
    };
  }, [result?.flow]);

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
  const preview = <ApprovalPreviewViews review={review} />;
  return module === "leave" || module === "overtime"
    ? <div className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6">{preview}</div>
    : preview;
}
