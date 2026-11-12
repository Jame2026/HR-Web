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
  return (
    <div className="space-y-3 pt-4 border-t border-slate-100">
      <div className="flex items-center gap-2">
        <i className="ri-contacts-book-line text-purple-600 text-sm" />
        <h4 className="text-xs font-black text-slate-600 uppercase tracking-wider">
          5. Communication &amp; Emergency Contacts
        </h4>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Email */}
        <div className="p-3 bg-slate-50/70 rounded-2xl border border-slate-100 group relative">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">
            Email Address
          </span>
          <div className="flex items-center justify-between mt-1">
            <p className="text-xs font-bold text-slate-800 truncate">
              {candidate.email}
            </p>
            <button
              type="button"
              onClick={() => onCopy(candidate.email, "Email")}
              className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-slate-700 text-xs cursor-pointer"
              title="Copy Email"
            >
              <i className={copiedField === "Email" ? "ri-check-line text-emerald-600" : "ri-file-copy-line"} />
            </button>
          </div>
        </div>

        {/* Phone Number */}
        <div className="p-3 bg-slate-50/70 rounded-2xl border border-slate-100 group relative">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">
            Phone Number
          </span>
          <div className="flex items-center justify-between mt-1">
            <p className="text-xs font-bold text-slate-800">
              {candidate.phone || <span className="text-slate-400 font-normal italic">Not recorded</span>}
            </p>
            {candidate.phone && (
              <button
                type="button"
                onClick={() => onCopy(candidate.phone, "Phone")}
                className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-slate-700 text-xs cursor-pointer"
                title="Copy Phone"
              >
                <i className={copiedField === "Phone" ? "ri-check-line text-emerald-600" : "ri-file-copy-line"} />
              </button>
            )}
          </div>
        </div>

        {/* Emergency Contact Name */}
        <div className="p-3 bg-slate-50/70 rounded-2xl border border-slate-100">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">
            Emergency Contact Name
          </span>
          <p className="text-xs font-bold text-slate-800 mt-1">
            {candidate.emergency_contact_name || <span className="text-slate-400 font-normal italic">Not recorded</span>}
          </p>
        </div>

        {/* Emergency Phone Number */}
        <div className="p-3 bg-slate-50/70 rounded-2xl border border-slate-100 group relative">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">
            Emergency Phone Number
          </span>
          <div className="flex items-center justify-between mt-1">
            <p className="text-xs font-bold text-slate-800">
              {candidate.emergency_phone_number || <span className="text-slate-400 font-normal italic">Not recorded</span>}
            </p>
            {candidate.emergency_phone_number && (
              <button
                type="button"
                onClick={() => onCopy(candidate.emergency_phone_number, "Emergency Phone")}
                className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-slate-700 text-xs cursor-pointer"
                title="Copy Emergency Phone"
              >
                <i className={copiedField === "Emergency Phone" ? "ri-check-line text-emerald-600" : "ri-file-copy-line"} />
              </button>
            )}
          </div>
        </div>

        {/* Current Address */}
        <div className="p-3 bg-slate-50/70 rounded-2xl border border-slate-100 sm:col-span-2 lg:col-span-4">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">
            Current Address
          </span>
          <p className="text-xs font-medium text-slate-800 mt-1">
            {candidate.current_address || candidate.location || (
              <span className="text-slate-400 font-normal italic">Not recorded</span>
            )}
          </p>
        </div>
      </div>
    </div>
  );
});
