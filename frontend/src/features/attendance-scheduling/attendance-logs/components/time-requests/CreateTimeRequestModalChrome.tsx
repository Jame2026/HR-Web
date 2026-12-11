import { useUiText as useAppUiText } from "@/hooks/useUiText";
interface ModalChromeProps {
  submitting: boolean;
  onClose: () => void;
}

/**
 * Render the alternate modal header and guard closing during submission.
 */
export function CreateTimeRequestModalHeader({ submitting, onClose }: Readonly<ModalChromeProps>) {
  const $ui = useAppUiText();
  return <>
        {/* Header */}
        <div className="px-6 py-5 border-b border-border flex items-center justify-between bg-muted">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-primary dark:bg-sky-400" />
              <h2 className="text-base sm:text-lg font-bold text-foreground">{$ui("Create Time Request (For Employee)")}</h2>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">{$ui("Submit an attendance punch request on behalf of staff for supervisor confirmation.")}</p>
          </div>
          <button
            type="button"
            aria-label={$ui("Close time request form")}
            disabled={submitting}
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground dark:hover:text-slate-200 hover:bg-accent transition-colors cursor-pointer"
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

/**
 * Render modal actions, guarding submission with employee, approver, and busy state.
 */
export function CreateTimeRequestModalActions({ submitting, onClose, employeeId, approverId }: Readonly<ModalActionsProps>) {
  const $ui = useAppUiText();
  return <>
          {/* Footer Actions */}
          <div className="pt-3 border-t border-border flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-foreground hover:bg-accent transition-colors cursor-pointer"
            >{$ui("Cancel")}</button>
            <button
              type="submit"
              disabled={submitting || !employeeId || !approverId}
              className="px-5 py-2.5 rounded-xl text-xs font-bold text-primary-foreground bg-primary hover:bg-[#1a2d61] dark:bg-sky-600 dark:hover:bg-sky-500 shadow-md shadow-[#253C7D]/20 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {submitting ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>{$ui("Submitting...")}</span>
                </>
              ) : (
                <>
                  <i className="ri-send-plane-fill text-sm" />
                  <span>{$ui("Submit for Supervisor Approval")}</span>
                </>
              )}
            </button>
          </div>
  </>;
}
