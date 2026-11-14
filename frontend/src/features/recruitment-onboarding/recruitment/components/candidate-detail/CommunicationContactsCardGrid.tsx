import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Candidate } from "../../types";

interface CommunicationContactsCardGridProps {
  candidate: Candidate;
  copiedField: string | null;
  onCopy: (text: string | null | undefined, label: string) => void;
}

export const CommunicationContactsCardGrid = memo(function CommunicationContactsCardGrid({
  candidate,
  copiedField,
  onCopy,
}: CommunicationContactsCardGridProps) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-3 pt-4 border-t border-border">
      <div className="flex items-center gap-2">
        <i className="ri-contacts-book-line text-purple-600 text-sm" />
        <h4 className="text-xs font-black text-foreground uppercase tracking-wider">{$ui("5. Communication & Emergency Contacts")}</h4>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Email */}
        <div className="p-3 bg-muted rounded-sm border border-border group relative">
          <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider block">{$ui("Email Address")}</span>
          <div className="flex items-center justify-between mt-1">
            <p className="text-xs font-bold text-foreground truncate">
              {candidate.email}
            </p>
            <button
              type="button"
              onClick={() => onCopy(candidate.email, "Email")}
              className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-foreground text-xs cursor-pointer"
              title={$ui("Copy Email")}
            >
              <i className={copiedField === "Email" ? "ri-check-line text-emerald-600" : "ri-file-copy-line"} />
            </button>
          </div>
        </div>

        {/* Phone Number */}
        <div className="p-3 bg-muted rounded-sm border border-border group relative">
          <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider block">{$ui("Phone Number")}</span>
          <div className="flex items-center justify-between mt-1">
            <p className="text-xs font-bold text-foreground">
              {candidate.phone || <span className="text-muted-foreground font-normal italic">{$ui("Not recorded")}</span>}
            </p>
            {candidate.phone && (
              <button
                type="button"
                onClick={() => onCopy(candidate.phone, "Phone")}
                className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-foreground text-xs cursor-pointer"
                title={$ui("Copy Phone")}
              >
                <i className={copiedField === "Phone" ? "ri-check-line text-emerald-600" : "ri-file-copy-line"} />
              </button>
            )}
          </div>
        </div>

        {/* Emergency Contact Name */}
        <div className="p-3 bg-muted rounded-sm border border-border">
          <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider block">{$ui("Emergency Contact Name")}</span>
          <p className="text-xs font-bold text-foreground mt-1">
            {candidate.emergency_contact_name || <span className="text-muted-foreground font-normal italic">{$ui("Not recorded")}</span>}
          </p>
        </div>

        {/* Emergency Phone Number */}
        <div className="p-3 bg-muted rounded-sm border border-border group relative">
          <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider block">{$ui("Emergency Phone Number")}</span>
          <div className="flex items-center justify-between mt-1">
            <p className="text-xs font-bold text-foreground">
              {candidate.emergency_phone_number || <span className="text-muted-foreground font-normal italic">{$ui("Not recorded")}</span>}
            </p>
            {candidate.emergency_phone_number && (
              <button
                type="button"
                onClick={() => onCopy(candidate.emergency_phone_number, "Emergency Phone")}
                className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-foreground text-xs cursor-pointer"
                title={$ui("Copy Emergency Phone")}
              >
                <i className={copiedField === "Emergency Phone" ? "ri-check-line text-emerald-600" : "ri-file-copy-line"} />
              </button>
            )}
          </div>
        </div>

        {/* Current Address */}
        <div className="p-3 bg-muted rounded-sm border border-border sm:col-span-2 lg:col-span-4">
          <span className="text-[10px] font-extrabold text-muted-foreground uppercase tracking-wider block">{$ui("Current Address")}</span>
          <p className="text-xs font-medium text-foreground mt-1">
            {candidate.current_address || candidate.location || (
              <span className="text-muted-foreground font-normal italic">{$ui("Not recorded")}</span>
            )}
          </p>
        </div>
      </div>
    </div>
  );
});
