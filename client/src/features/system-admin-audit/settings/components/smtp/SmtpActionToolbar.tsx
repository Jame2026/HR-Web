import React from "react";

interface SmtpActionToolbarProps {
  saving: boolean;
  dirty: boolean;
  save: () => Promise<void>;
  isConfigured: boolean;
  testRecipient: string;
  setTestRecipient: (val: string) => void;
  testing: boolean;
  sendTest: (recipient?: string) => Promise<void>;
}

export const SmtpActionToolbar: React.FC<SmtpActionToolbarProps> = ({
  saving,
  dirty,
  save,
  isConfigured,
  testRecipient,
  setTestRecipient,
  testing,
  sendTest,
}) => {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
      <div className="flex items-center gap-2.5">
        <button
          id="smtp-save-btn"
          type="button"
          disabled={saving || !dirty}
          onClick={save}
          className="flex items-center gap-1.5 px-4 py-2 bg-[#253C7D] dark:bg-blue-600 hover:bg-[#1F336A] dark:hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer"
        >
          {saving ? (
            <>
              <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>Saving...</span>
            </>
          ) : (
            <>
              <i className="ri-save-line text-xs" />
              <span>Save Settings</span>
            </>
          )}
        </button>

        {dirty && (
          <span className="text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1">
            <i className="ri-error-warning-line text-xs" /> Unsaved changes
          </span>
        )}
      </div>

      {isConfigured && (
        <div className="flex items-center gap-2">
          <input
            type="email"
            value={testRecipient}
            onChange={(e) => setTestRecipient(e.target.value)}
            placeholder="Test email recipient..."
            className="px-3 py-1.5 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl text-xs text-gray-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-[#253C7D] w-48"
          />
          <button
            id="smtp-test-btn"
            type="button"
            disabled={testing || dirty}
            onClick={() => sendTest(testRecipient)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-gray-100 hover:bg-gray-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-50 text-gray-700 dark:text-slate-300 border border-gray-200 dark:border-slate-700 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
          >
            {testing ? (
              <>
                <span className="w-3 h-3 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
                <span>Sending...</span>
              </>
            ) : (
              <>
                <i className="ri-mail-send-line text-xs" />
                <span>Send Test</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
};
