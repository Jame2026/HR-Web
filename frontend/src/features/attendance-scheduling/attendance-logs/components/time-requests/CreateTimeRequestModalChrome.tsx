interface ModalChromeProps {
  submitting: boolean;
  onClose: () => void;
}

export function CreateTimeRequestModalHeader({ submitting, onClose }: Readonly<ModalChromeProps>) {
  return <>
        {/* Header */}
        <div className="px-6 py-5 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#253C7D] dark:bg-sky-400" />
              <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-slate-100">
                Create Time Request (For Employee)
              </h2>
            </div>
            <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">
              Submit an attendance punch request on behalf of staff for supervisor confirmation.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close time request form"
            disabled={submitting}
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-600 dark:hover:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

  </>;
}

interface ModalActionsProps extends ModalChromeProps {
  employeeId: string;
  approverId: string;
}

export function CreateTimeRequestModalActions({ submitting, onClose, employeeId, approverId }: Readonly<ModalActionsProps>) {
  return <>
          {/* Footer Actions */}
          <div className="pt-3 border-t border-gray-100 dark:border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !employeeId || !approverId}
              className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#253C7D] hover:bg-[#1a2d61] dark:bg-sky-600 dark:hover:bg-sky-500 shadow-md shadow-[#253C7D]/20 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {submitting ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Submitting...</span>
                </>
              ) : (
                <>
                  <i className="ri-send-plane-fill text-sm" />
                  <span>Submit for Supervisor Approval</span>
                </>
              )}
            </button>
          </div>
  </>;
}
