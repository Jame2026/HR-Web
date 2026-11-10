import React, { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";

interface MissionsHeaderProps {
  title?: string;
  onCreateNewMission: () => void;
  onCreateMissionRequest: () => void;
  onCreateMissionRequestFor: () => void;
  onCreateWorkingOutside?: () => void;
  onCreateWorkingOutsideRequest?: () => void;
  hideMissionMenu?: boolean;
  onOpenSettings?: () => void;
  canManageSettings?: boolean;
  onCreateForEmployee?: () => void;
  onCreateSelf?: () => void;
  onGoToSettings?: () => void;
  showCreateForEmployee?: boolean;
  showCreateSelf?: boolean;
}

export const MissionsHeader: React.FC<MissionsHeaderProps> = ({
  title = "Missions",
  onCreateNewMission,
  onCreateMissionRequest,
  onCreateMissionRequestFor,
  onCreateWorkingOutside,
  onCreateWorkingOutsideRequest,
  hideMissionMenu = false,
  onOpenSettings,
  canManageSettings = true,
  onCreateForEmployee,
  onCreateSelf,
  onGoToSettings,
}) => {
  onCreateMissionRequestFor = onCreateForEmployee ?? onCreateMissionRequestFor;
  onCreateMissionRequest = onCreateSelf ?? onCreateMissionRequest;
  onOpenSettings = onGoToSettings ?? onOpenSettings;
  const [showDropdown, setShowDropdown] = useState(false);
  const [showOutsideDropdown, setShowOutsideDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const outsideDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const insideMissionMenu = dropdownRef.current?.contains(target) ?? false;
      const insideOutsideMenu = outsideDropdownRef.current?.contains(target) ?? false;
      if (!insideMissionMenu && !insideOutsideMenu) {
        setShowDropdown(false);
        setShowOutsideDropdown(false);
      }
    };
    if (showDropdown) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showDropdown]);

  return (
    <div className="flex items-center justify-between pt-1 pb-3">
      {/* Title */}
      <div className="flex items-center gap-3">
        <h1 className="text-xl font-normal text-slate-700 dark:text-slate-200 tracking-tight">
          {title}
        </h1>
      </div>

      {/* Top Right Actions */}
      <div className="flex items-center gap-2">
        {(onCreateWorkingOutside || onCreateWorkingOutsideRequest) && (
          <div className="relative" ref={outsideDropdownRef}>
            <button
              type="button"
              onClick={() => setShowOutsideDropdown((open) => !open)}
              className="px-4 py-1.5 rounded-sm bg-[#253C7D] hover:bg-[#1E3066] text-white text-xs font-medium flex items-center gap-2 transition-all cursor-pointer shadow-2xs"
            >
              <i className="ri-map-pin-user-line text-sm" />
              <span>Working Outside</span>
              <i className={`ri-arrow-down-s-line text-xs transition-transform duration-150 ${showOutsideDropdown ? "rotate-180" : ""}`} />
            </button>
            {showOutsideDropdown && (
              <div className="absolute right-0 top-8 w-60 rounded-md bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 shadow-xl py-1 z-50 text-xs animate-in fade-in zoom-in-95 duration-100">
                {onCreateWorkingOutside && <button type="button" onClick={() => { setShowOutsideDropdown(false); onCreateWorkingOutside(); }} className="w-full text-left px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer"><i className="ri-map-pin-add-line text-sm text-[#253C7D] shrink-0 w-5 text-center" /><span>Add Working Outside</span></button>}
                {onCreateWorkingOutsideRequest && <button type="button" onClick={() => { setShowOutsideDropdown(false); onCreateWorkingOutsideRequest(); }} className="w-full text-left px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer"><i className="ri-file-list-3-line text-sm text-[#253C7D] shrink-0 w-5 text-center" /><span>Add Working Outside Request</span></button>}
              </div>
            )}
          </div>
        )}
        {!hideMissionMenu && <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setShowDropdown(!showDropdown)}
            className="px-4 py-1.5 rounded-xs bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer shadow-2xs"
          >
            <span>Missions</span>
            <i className={`ri-arrow-down-s-line text-xs transition-transform duration-150 ${showDropdown ? "rotate-180" : ""}`} />
          </button>

          {showDropdown && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 top-8 w-60 rounded-md bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 shadow-xl py-1 z-50 text-xs animate-in fade-in zoom-in-95 duration-100 font-sans"
            >
              <button
                type="button"
                onClick={() => {
                  setShowDropdown(false);
                  onCreateNewMission();
                }}
                className="w-full text-left px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer"
              >
                <i className="ri-add-circle-line text-sm text-[#253C7D] dark:text-sky-400 shrink-0 w-5 text-center" />
                <span>Create New Mission</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowDropdown(false);
                  onCreateMissionRequest();
                }}
                className="w-full text-left px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer"
              >
                <i className="ri-mail-line text-sm text-slate-500 dark:text-slate-400 shrink-0 w-5 text-center" />
                <span>Create Mission Request</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowDropdown(false);
                  onCreateMissionRequestFor();
                }}
                className="w-full text-left px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer"
              >
                <i className="ri-mail-send-line text-sm text-slate-500 dark:text-slate-400 shrink-0 w-5 text-center" />
                <span>Create Mission Request For</span>
              </button>

              {canManageSettings && (
                <Link
                  to="/missions/settings"
                  onClick={() => {
                    setShowDropdown(false);
                    if (onOpenSettings) onOpenSettings();
                  }}
                  className="w-full text-left px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer border-t border-slate-100 dark:border-slate-700"
                >
                  <i className="ri-settings-3-line text-sm text-slate-500 dark:text-slate-400 shrink-0 w-5 text-center" />
                  <span>Setting</span>
                </Link>
              )}
            </div>
          )}
        </div>}
      </div>
    </div>
  );
};
