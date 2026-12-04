import { AssetActionLabel } from "../shared/AssetActionLabel";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { TicketFormState } from "../../types";
import { TICKET_CATEGORIES } from "../../constants";

interface TicketModalProps {
  isOpen: boolean;
  onClose: () => void;
  ticketForm: TicketFormState;
  setTicketForm: React.Dispatch<React.SetStateAction<TicketFormState>>;
  saving: boolean;
  onSubmit: (e: React.FormEvent) => void | Promise<void>;
}

export const TicketModal = memo(function TicketModal({
  isOpen,
  onClose,
  ticketForm,
  setTicketForm,
  saving,
  onSubmit,
}: TicketModalProps) {
  const $ui = useAppUiText();
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-2xl animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-lg font-extrabold text-foreground">{$ui("Log IT Support Ticket")}</h3>
            <p className="text-xs text-muted-foreground mt-0.5">{$ui("Submit an incident or hardware request to IT support")}</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Issue Subject / Summary *")}</label>
            <input
              type="text"
              required
              value={ticketForm.title}
              onChange={(e) => setTicketForm({ ...ticketForm, title: e.target.value })}
              placeholder={$ui("e.g. Broken monitor display screen")}
              className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs text-foreground focus:bg-white focus:outline-none focus:border-primary font-medium"
            />
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Category")}</label>
              <select
                value={ticketForm.category}
                onChange={(e) => setTicketForm({ ...ticketForm, category: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs text-foreground font-bold focus:bg-white focus:outline-none focus:border-primary cursor-pointer"
              >
                {TICKET_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Priority Level")}</label>
              <select
                value={ticketForm.priority}
                onChange={(e) => setTicketForm({ ...ticketForm, priority: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs text-foreground font-bold focus:bg-white focus:outline-none focus:border-primary cursor-pointer"
              >
                <option value="low">{$ui("Low")}</option>
                <option value="medium">{$ui("Medium")}</option>
                <option value="high">{$ui("High")}</option>
                <option value="critical">{$ui("Critical / Urgent")}</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Requester Name *")}</label>
            <input
              type="text"
              required
              value={ticketForm.requester_name}
              onChange={(e) => setTicketForm({ ...ticketForm, requester_name: e.target.value })}
              placeholder={$ui("Your name or employee name")}
              className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs text-foreground focus:bg-white focus:outline-none focus:border-primary font-medium"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Description & Steps to Reproduce")}</label>
            <textarea
              rows={3}
              value={ticketForm.description}
              onChange={(e) => setTicketForm({ ...ticketForm, description: e.target.value })}
              placeholder={$ui("Provide additional details regarding the malfunction or request...")}
              className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs text-foreground focus:bg-white focus:outline-none focus:border-primary font-medium resize-none leading-relaxed"
            />
          </div>

          <div className="pt-4 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-bold text-muted-foreground hover:text-foreground hover:bg-accent rounded-xl transition-colors cursor-pointer"
            >{$ui("Cancel")}</button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-primary hover:bg-primary text-primary-foreground text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50"
            >
              <AssetActionLabel loading={saving}>{$ui("Submit IT Ticket")}</AssetActionLabel>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
});
