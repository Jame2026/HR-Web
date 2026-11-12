import React from "react";

interface ViewMissionHeaderProps {
  onBack: () => void;
}

export const ViewMissionHeader: React.FC<ViewMissionHeaderProps> = ({ onBack }) => {
  return (
    <div className="flex items-center justify-between pb-3 border-b border-slate-200/80 dark:border-slate-800 mb-6">
      <h1 className="text-xl font-normal text-slate-700 dark:text-slate-200 tracking-tight">
        View Mission Detail
      </h1>
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-200/80 hover:bg-slate-300/80 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium rounded-sm transition-colors cursor-pointer"
      >
        <i className="ri-arrow-left-line text-xs" />
        <span>Back</span>
      </button>
    </div>
  );
};

