import React from "react";

interface MissionDetailHeaderProps {
  title: string;
  onClose: () => void;
}

export const MissionDetailHeader: React.FC<MissionDetailHeaderProps> = ({ title, onClose }) => {
  return (
    <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900">
      <div>
        <h2 className="text-base font-semibold text-slate-800 dark:text-slate-100">{title}</h2>
        <p className="text-[11px] text-slate-400 mt-0.5">Mission &amp; Working Outside Details</p>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        aria-label="Close"
      >
        <i className="ri-close-line text-lg" />
      </button>
    </div>
  );
};

