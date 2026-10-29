import { memo } from "react";
import { useNavigate } from "react-router-dom";

interface ExitSettingsHeaderProps {
  onBack?: () => void;
}

export const ExitSettingsHeader = memo(function ExitSettingsHeader({
  onBack,
}: ExitSettingsHeaderProps) {
  const navigate = useNavigate();

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      navigate("/exit");
    }
  };

  return (
    <div className="flex items-center justify-between gap-4 mb-3">
      <div>
        <h1 className="text-xl font-normal text-slate-700 dark:text-slate-200 tracking-tight">
          Exit Setting
        </h1>
      </div>

      <button
        type="button"
        onClick={handleBack}
        className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded transition-colors shadow-2xs cursor-pointer"
      >
        <i className="ri-arrow-left-line text-xs" />
        <span>Back</span>
      </button>
    </div>
  );
});
