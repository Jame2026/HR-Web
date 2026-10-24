import React from "react";
import type { SmtpConfig } from "../../hooks/useSmtpSettings";

interface SmtpFeatureTogglesProps {
  sendOnSignup: string;
  sendOnInvite: string;
  onUpdate: (key: keyof SmtpConfig, val: string) => void;
}

export const SmtpFeatureToggles: React.FC<SmtpFeatureTogglesProps> = ({
  sendOnSignup,
  sendOnInvite,
  onUpdate,
}) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
      <div className="flex items-center justify-between p-4 rounded-2xl border border-gray-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#253C7D] dark:text-blue-400 flex items-center justify-center shrink-0">
            <i className="ri-shield-check-line text-lg" />
          </div>
          <span className="text-xs font-semibold text-gray-800 dark:text-slate-200">
            Sign-up verification emails
          </span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={sendOnSignup === "true"}
          onClick={() => onUpdate("smtp_send_on_signup", sendOnSignup === "true" ? "false" : "true")}
          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
            sendOnSignup === "true" ? "bg-emerald-600" : "bg-gray-300 dark:bg-slate-700"
          }`}
        >
          <span
            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
              sendOnSignup === "true" ? "translate-x-5" : "translate-x-0"
            }`}
          />
        </button>
      </div>

      <div className="flex items-center justify-between p-4 rounded-2xl border border-gray-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <i className="ri-user-add-line text-lg" />
          </div>
          <span className="text-xs font-semibold text-gray-800 dark:text-slate-200">
            User invitation emails
          </span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={sendOnInvite !== "false"}
          onClick={() => onUpdate("smtp_send_on_invite", sendOnInvite !== "false" ? "false" : "true")}
          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
            sendOnInvite !== "false" ? "bg-emerald-600" : "bg-gray-300 dark:bg-slate-700"
          }`}
        >
          <span
            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
              sendOnInvite !== "false" ? "translate-x-5" : "translate-x-0"
            }`}
          />
        </button>
      </div>
    </div>
  );
};
