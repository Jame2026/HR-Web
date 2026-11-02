import React, { useEffect, useRef } from "react";
import type { MissionRecord } from "../../types";

interface MissionActionMenuProps {
  mission: MissionRecord;
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  onSelectMission: (m: MissionRecord) => void;
  onVoidMission?: (m: MissionRecord) => void;
}

export const MissionActionMenu: React.FC<MissionActionMenuProps> = ({
  mission,
  isOpen,
  onToggle,
  onClose,
  onSelectMission,
  onVoidMission,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [isOpen, onClose]);

  return (
    <div className="relative inline-block text-left" ref={containerRef}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-medium shadow-2xs transition-colors cursor-pointer"
        aria-label="Actions"
      >
        <i className="ri-settings-3-line text-xs" />
        <i className="ri-arrow-down-s-fill text-[10px]" />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-1 w-44 rounded-md shadow-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 py-1 z-20 animate-in fade-in-50">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
              onSelectMission(mission);
            }}
            className="w-full text-left px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 flex items-center gap-2 cursor-pointer transition-colors"
          >
            <i className="ri-eye-line text-sm text-slate-400" />
            <span>View this mission</span>
          </button>
          {onVoidMission && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
                onVoidMission(mission);
              }}
              className="w-full text-left px-3.5 py-2 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2 cursor-pointer transition-colors"
            >
              <i className="ri-file-close-line text-sm text-rose-500" />
              <span>Void this mission</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

