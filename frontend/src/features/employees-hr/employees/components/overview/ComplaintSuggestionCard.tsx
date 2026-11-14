import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useEffect, useCallback, useRef } from "react";
import { api } from "@/shared/lib/apiClient";
import type { Employee } from "../../types";
import { EmployeeMovementAttachmentSection } from "./movements/EmployeeMovementAttachmentSection";

export interface FeedbackItem {
  id: string;
  type: "complaint" | "suggestion" | "grievance";
  subject: string;
  details: string;
  date: string;
  status: "pending" | "in_review" | "resolved" | "dismissed";
  target_to?: string | null;
  direction?: "receiving" | "issuing";
}

interface ComplaintSuggestionCardProps {
  employee: Employee;
  onCountLoaded?: (count: number) => void;
}

export const ComplaintSuggestionCard: React.FC<ComplaintSuggestionCardProps> = ({
  employee,
  onCountLoaded,
}) => {
  const $ui = useAppUiText();
  const [items, setItems] = useState<FeedbackItem[]>([]);
  const [, setLoading] = useState(true);

  const onCountLoadedRef = useRef(onCountLoaded);
  useEffect(() => {
    onCountLoadedRef.current = onCountLoaded;
  }, [onCountLoaded]);

  const loadFeedback = useCallback(async () => {
    if (!employee?.id) return;
    setLoading(true);
    try {
      const data = await api.get<Array<{
        id: string; employee_id?: string | null; type: FeedbackItem["type"]; subject: string;
        details: string; entry_date: string; status: FeedbackItem["status"]; target_to?: string | null;
        direction?: FeedbackItem["direction"];
      }>>("/hr/complaints");

      if (data) {
        const mapped: FeedbackItem[] = data.filter((item) => item.employee_id === employee.id).map((d) => ({
          id: d.id,
          type: d.type,
          subject: d.subject,
          details: d.details,
          date: d.entry_date,
          status: d.status,
          target_to: d.target_to,
          direction: d.direction || "receiving",
        }));
        setItems(mapped);
        onCountLoadedRef.current?.(mapped.length);
      }
    } catch (err) {
      console.warn("Could not load complaints/suggestions:", err);
    } finally {
      setLoading(false);
    }
  }, [employee?.id]);

  useEffect(() => {
    loadFeedback();
  }, [loadFeedback]);

  const receivingItems = items.filter((i) => i.direction !== "issuing");
  const issuingItems = items.filter((i) => i.direction === "issuing");

  return (
    <div className="bg-white border border-border rounded-sm sm:rounded-md p-5 sm:p-6 shadow-xs space-y-6">
      {/* 1. Receiving Complaints/Suggestions */}
      <div>
        <h3 className="text-[13px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider mb-3">{$ui("RECEIVING COMPLAINTS/SUGGESTIONS")}</h3>
        {receivingItems.length === 0 ? (
          <div className="py-2.5 px-4 bg-muted border border-border rounded text-center text-[13px] text-muted-foreground">{$ui("No records found")}</div>
        ) : (
          <div className="space-y-2">
            {receivingItems.map((item) => (
              <div
                key={item.id}
                className="p-3 bg-muted border border-border rounded text-[13px] flex justify-between"
              >
                <div>
                  <span className="font-semibold text-foreground">{item.subject}</span>
                  <p className="text-muted-foreground text-xs mt-0.5">{item.details}</p>
                </div>
                <span className="text-xs text-muted-foreground">{item.date}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 2. Issuing Complaints/Suggestions */}
      <div>
        <h3 className="text-[13px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider mb-3">{$ui("ISSUING COMPLAINTS/SUGGESTIONS")}</h3>
        {issuingItems.length === 0 ? (
          <div className="py-2.5 px-4 bg-muted border border-border rounded text-center text-[13px] text-muted-foreground">{$ui("No records found")}</div>
        ) : (
          <div className="space-y-2">
            {issuingItems.map((item) => (
              <div
                key={item.id}
                className="p-3 bg-muted border border-border rounded text-[13px] flex justify-between"
              >
                <div>
                  <span className="font-semibold text-foreground">{item.subject}</span>
                  <p className="text-muted-foreground text-[11px] mt-0.5">{item.details}</p>
                </div>
                <span className="text-[11px] text-muted-foreground">{item.date}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. Attachment Info Section */}
      <EmployeeMovementAttachmentSection employee={employee} categoryKey="complaints" />
    </div>
  );
};
