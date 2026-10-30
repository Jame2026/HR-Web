import React, { useState, useRef, useEffect } from "react";
import type { MissionRecord } from "../types";

interface MissionsFilterBarProps {
  search: string;
  onSearchChange: (val: string) => void;
  selectedType: string;
  onTypeChange: (val: string) => void;
  missionTypes: string[];
  missionsCount: number;
}

export const MissionsFilterBar: React.FC<MissionsFilterBarProps> = ({
  search,
  onSearchChange,
  selectedType,
  onTypeChange,
  missionTypes,
  missionsCount,
}) => {
  const [showTypeMenu, setShowTypeMenu] = useState(false);
  const typeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (typeRef.current && !typeRef.current.contains(e.target as Node)) {
        setShowTypeMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 pb-3 pt-1">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Search input with square blue button matching screenshot */}
        <div className="flex rounded-sm overflow-hidden border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 w-64 md:w-80 shadow-2xs focus-within:border-[#253C7D] h-8">
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search..."
            className="flex-1 px-3 py-1 text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none bg-white dark:bg-slate-800"
          />
          <button
            type="button"
            className="px-3 bg-[#253C7D] hover:bg-[#1E3066] text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <i className="ri-search-line text-xs" />
          </button>
        </div>

        {/* Right filter controls matching screenshot */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Mission Type Dropdown */}
          <div className="relative" ref={typeRef}>
            <button
              type="button"
              onClick={() => setShowTypeMenu(!showTypeMenu)}
              className={`px-3 py-1 rounded-full border text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                selectedType
                  ? "border-[#253C7D] bg-[#253C7D] text-white"
                  : "border-sky-400 text-sky-600 dark:text-sky-400 bg-white dark:bg-slate-900 hover:bg-sky-50 dark:hover:bg-slate-800"
              }`}
            >
              <span>{selectedType || "Mission Type"}</span>
              <i className="ri-arrow-down-s-line text-xs" />
            </button>

            {showTypeMenu && (
              <div className="absolute right-0 top-full mt-1 z-30 w-44 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg py-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    onTypeChange("");
                    setShowTypeMenu(false);
                  }}
                  className={`flex w-full px-3 py-1.5 text-left hover:bg-slate-50 dark:hover:bg-slate-700/50 ${
                    !selectedType ? "text-sky-600 font-semibold" : "text-slate-700 dark:text-slate-300"
                  }`}
                >
                  All Types
                </button>
                {missionTypes.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      onTypeChange(t);
                      setShowTypeMenu(false);
                    }}
                    className={`flex w-full px-3 py-1.5 text-left hover:bg-slate-50 dark:hover:bg-slate-700/50 ${
                      selectedType === t ? "text-sky-600 font-semibold" : "text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
};

