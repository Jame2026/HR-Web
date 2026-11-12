import React, { useEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import type { MissionRecord } from "../../types";
import { calculateFlexibleMenuPosition } from "../../utils/menuPositionUtils";

interface MissionActionMenuProps {
  mission: MissionRecord;
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  onSelectMission: (m: MissionRecord) => void;
  onVoidMission?: (m: MissionRecord) => void;
  onDeleteMission?: (m: MissionRecord) => void;
}

export const MissionActionMenu: React.FC<MissionActionMenuProps> = ({
  mission,
  isOpen,
  onToggle,
  onClose,
  onSelectMission,
  onVoidMission,
  onDeleteMission,
}) => {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);

  const updatePosition = useCallback(() => {
    if (!buttonRef.current) return;
    let itemsCount = 1;
    if (onVoidMission) itemsCount++;
    if (onDeleteMission) itemsCount++;
    const menuHeight = itemsCount * 36 + 10;
    const pos = calculateFlexibleMenuPosition(buttonRef.current, 176, menuHeight, 8);
    setCoords(pos);
  }, [onVoidMission, onDeleteMission]);

  useEffect(() => {
    if (!isOpen) return;
    updatePosition();
    const handleScrollOrResize = () => updatePosition();
    const handleOutside = (e: MouseEvent) => {
      if (buttonRef.current && !buttonRef.current.contains(e.target as Node)) {
        const menuEl = document.getElementById(`mission-menu-${mission.id}`);
        if (menuEl && !menuEl.contains(e.target as Node)) {
          onClose();
        }
      }
    };
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);
    document.addEventListener("mousedown", handleOutside);
    return () => {
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
      document.removeEventListener("mousedown", handleOutside);
    };
  }, [isOpen, onClose, updatePosition, mission.id]);

  return (
    <div className="relative inline-block text-left">
      <button
        ref={buttonRef}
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

      {isOpen &&
        coords &&
        createPortal(
          <div
            id={`mission-menu-${mission.id}`}
            style={{
              position: "fixed",
              top: `${coords.top}px`,
              left: `${coords.left}px`,
            }}
            className="w-44 rounded-md shadow-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 py-1 z-50 animate-in fade-in-50 text-xs"
          >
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
            {onDeleteMission && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClose();
                  onDeleteMission(mission);
                }}
                className="w-full text-left px-3.5 py-2 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2 cursor-pointer transition-colors"
              >
                <i className="ri-delete-bin-line text-sm text-rose-500" />
                <span>Delete this mission</span>
              </button>
            )}
          </div>,
          document.body
        )}
    </div>
  );
};
