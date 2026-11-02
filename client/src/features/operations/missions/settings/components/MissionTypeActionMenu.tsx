import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import type { MissionTypeOption } from "../../types";

interface MissionTypeActionMenuProps {
  typeItem: MissionTypeOption;
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  onEdit: (t: MissionTypeOption) => void;
  onToggleStatus: (t: MissionTypeOption) => void;
  onDelete: (id: string) => void;
}

export const MissionTypeActionMenu: React.FC<MissionTypeActionMenuProps> = ({
  typeItem,
  isOpen,
  onToggle,
  onClose,
  onEdit,
  onToggleStatus,
  onDelete,
}) => {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [coords, setCoords] = React.useState<{ top: number; left: number } | null>(null);

  const updatePosition = React.useCallback(() => {
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const menuWidth = 144;
      const left = Math.max(8, rect.right - menuWidth);
      setCoords({
        top: rect.bottom + 4,
        left,
      });
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      updatePosition();
      const handleScroll = () => updatePosition();
      const handleClick = (e: MouseEvent) => {
        if (buttonRef.current && !buttonRef.current.contains(e.target as Node)) {
          const menuEl = document.getElementById(`mission-action-menu-${typeItem.id}`);
          if (menuEl && !menuEl.contains(e.target as Node)) {
            onClose();
          }
        }
      };
      window.addEventListener("scroll", handleScroll, true);
      document.addEventListener("mousedown", handleClick);
      return () => {
        window.removeEventListener("scroll", handleScroll, true);
        document.removeEventListener("mousedown", handleClick);
      };
    }
  }, [isOpen, onClose, updatePosition, typeItem.id]);

  const isCurrentActive = (typeItem.status || "").toLowerCase() === "active";

  return (
    <>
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
            id={`mission-action-menu-${typeItem.id}`}
            style={{
              position: "fixed",
              top: `${coords.top}px`,
              left: `${coords.left}px`,
            }}
            className="w-36 rounded-md shadow-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 py-1 z-50 animate-in fade-in-50 text-xs"
          >
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(typeItem);
              }}
              className="w-full text-left px-3.5 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 flex items-center gap-2 cursor-pointer transition-colors"
            >
              <i className="ri-edit-line text-slate-400" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onToggleStatus(typeItem);
              }}
              className="w-full text-left px-3.5 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 flex items-center gap-2 cursor-pointer transition-colors"
            >
              <i className={isCurrentActive ? "ri-forbid-line text-amber-500" : "ri-checkbox-circle-line text-emerald-500"} />
              <span>{isCurrentActive ? "Disable" : "Enable"}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onDelete(typeItem.id);
              }}
              className="w-full text-left px-3.5 py-2 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2 cursor-pointer transition-colors"
            >
              <i className="ri-delete-bin-line text-rose-500" />
              <span>Delete</span>
            </button>
          </div>,
          document.body
        )}
    </>
  );
};

