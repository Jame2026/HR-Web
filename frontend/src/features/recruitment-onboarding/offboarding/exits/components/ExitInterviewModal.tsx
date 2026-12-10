import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import React, { useState } from "react";
import type { EmployeeExit } from "../types";
import { toast } from "@/components/Toast";
import { formatKhmerFullName } from "@/shared/lib/employeeName";

interface ExitInterviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  exitItem: EmployeeExit | null;
}

export const ExitInterviewModal: React.FC<ExitInterviewModalProps> = ({
  isOpen,
  onClose,
  exitItem,
}) => {
  const $ui = useAppUiText();
  const [feedback, setFeedback] = useState("");
  const [satisfaction, setSatisfaction] = useState("Neutral");
  const [handoverComplete, setHandoverComplete] = useState(true);

  if (!isOpen || !exitItem) return null;

  const emp = exitItem.employees as any;
  const name = formatKhmerFullName(emp);

  const handleSave = (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    toast(appUiText("Exit Interview Saved"), appUiText("Exit interview recorded for {{value0}}.", { value0: (name) }), "success");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/40 backdrop-blur-2xs animate-in fade-in">
      <div className="bg-white border border-border rounded-lg shadow-2xl w-full max-w-lg overflow-hidden text-xs">
        <div className="px-5 py-3 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <i className="ri-chat-1-line text-base text-primary" />
            <h3 className="font-semibold text-foreground text-sm">{$ui("Exit Interview -")}{" "}{name}</h3>
          </div>
          <button type="button" onClick={onClose} className="text-muted-foreground hover:text-foreground cursor-pointer">
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4">
          <div>
            <label className="block font-medium text-foreground mb-1">{$ui("Overall Experience / Satisfaction")}</label>
            <select
              value={satisfaction}
              onChange={(e) => setSatisfaction(e.target.value)}
              className="w-full px-3 py-1.5 border border-input rounded bg-white text-foreground"
            >
              <option value="Very Satisfied">{$ui("Very Satisfied")}</option>
              <option value="Satisfied">{$ui("Satisfied")}</option>
              <option value="Neutral">{$ui("Neutral")}</option>
              <option value="Dissatisfied">{$ui("Dissatisfied")}</option>
              <option value="Very Dissatisfied">{$ui("Very Dissatisfied")}</option>
            </select>
          </div>

          <div>
            <label className="block font-medium text-foreground mb-1">{$ui("Key Feedback & Reasons for Leaving")}</label>
            <textarea
              rows={3}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder={$ui("Record notes, suggestions, and career feedback...")}
              className="w-full px-3 py-2 border border-input rounded bg-white text-foreground"
            />
          </div>

          <label className="flex items-center gap-2 cursor-pointer text-foreground">
            <input
              type="checkbox"
              checked={handoverComplete}
              onChange={(e) => setHandoverComplete(e.target.checked)}
              className="w-4 h-4 rounded text-primary"
            />
            <span>{$ui("Assets and responsibilities handover verified")}</span>
          </label>

          <div className="pt-3 border-t border-border flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded bg-muted text-foreground hover:bg-slate-200 cursor-pointer"
            >{$ui("Cancel")}</button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded bg-primary text-primary-foreground hover:bg-[#1E3066] cursor-pointer"
            >{$ui("Save Interview")}</button>
          </div>
        </form>
      </div>
    </div>
  );
};
