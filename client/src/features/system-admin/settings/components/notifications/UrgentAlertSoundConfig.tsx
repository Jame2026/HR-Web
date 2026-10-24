import React from "react";
import { ALERT_SOUND_OPTIONS, type AlertSoundType } from "@/lib/alertSounds";

interface UrgentAlertSoundConfigProps {
  currentIntervalSec: number;
  intervalUnit: "seconds" | "minutes";
  setIntervalUnit: (u: "seconds" | "minutes") => void;
  handleIntervalChange: (sec: number) => void;
  currentSound: AlertSoundType;
  handleSelectSound: (soundId: AlertSoundType) => void;
  handleTestCurrentSound: () => void;
  currentVol: number;
  handleVolumeChange: (vol: number) => void;
}

const INTERVAL_PRESETS = [
  { label: "15s", sec: 15 },
  { label: "30s", sec: 30 },
  { label: "45s", sec: 45 },
  { label: "1m", sec: 60 },
  { label: "2m", sec: 120 },
  { label: "5m", sec: 300 },
  { label: "10m", sec: 600 },
];

export const UrgentAlertSoundConfig: React.FC<UrgentAlertSoundConfigProps> = ({
  currentIntervalSec,
  intervalUnit,
  setIntervalUnit,
  handleIntervalChange,
  currentSound,
  handleSelectSound,
  handleTestCurrentSound,
  currentVol,
  handleVolumeChange,
}) => {
  return (
    <div className="space-y-6">
      {/* Reminder Interval Input */}
      <div className="p-4 bg-slate-50/70 dark:bg-slate-800/50 rounded-xl border border-slate-200/80 dark:border-slate-700 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block">
            Reminder Interval (Repeat Until Acknowledged)
          </span>

          {/* Unit Switcher */}
          <div className="flex items-center bg-white dark:bg-slate-900 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => {
                if (currentIntervalSec === 0) handleIntervalChange(30);
                else if (intervalUnit === "minutes") handleIntervalChange(Math.max(5, Math.round(currentIntervalSec)));
                setIntervalUnit("seconds");
              }}
              className={`px-2.5 py-1 text-xs font-bold rounded-md transition-all cursor-pointer ${
                intervalUnit === "seconds" && currentIntervalSec > 0
                  ? "bg-[#253C7D] dark:bg-blue-600 text-white shadow-2xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
              }`}
            >
              Seconds
            </button>
            <button
              type="button"
              onClick={() => {
                if (currentIntervalSec === 0) handleIntervalChange(60);
                setIntervalUnit("minutes");
              }}
              className={`px-2.5 py-1 text-xs font-bold rounded-md transition-all cursor-pointer ${
                intervalUnit === "minutes" && currentIntervalSec > 0
                  ? "bg-[#253C7D] dark:bg-blue-600 text-white shadow-2xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
              }`}
            >
              Minutes
            </button>
            <button
              type="button"
              onClick={() => handleIntervalChange(0)}
              className={`px-2.5 py-1 text-xs font-bold rounded-md transition-all cursor-pointer ${
                currentIntervalSec === 0
                  ? "bg-[#253C7D] dark:bg-blue-600 text-white shadow-2xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
              }`}
            >
              Once Only
            </button>
          </div>
        </div>

        {/* Input Field + Presets */}
        {currentIntervalSec > 0 ? (
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
            <div className="flex items-center gap-2 bg-white dark:bg-slate-900 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 w-full sm:w-56 shadow-2xs">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 shrink-0">Every</span>
              <input
                type="number"
                min={intervalUnit === "seconds" ? 5 : 1}
                max={intervalUnit === "seconds" ? 3600 : 60}
                value={intervalUnit === "minutes" ? Math.max(1, Math.round(currentIntervalSec / 60)) : currentIntervalSec}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (intervalUnit === "minutes") {
                    handleIntervalChange(Math.max(1, val) * 60);
                  } else {
                    handleIntervalChange(Math.max(5, val));
                  }
                }}
                className="w-full text-sm font-bold text-slate-900 dark:text-white bg-transparent focus:outline-none"
              />
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                {intervalUnit === "minutes" ? "min(s)" : "sec(s)"}
              </span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {INTERVAL_PRESETS.map((preset) => {
                const isSelected = currentIntervalSec === preset.sec;
                return (
                  <button
                    key={preset.sec}
                    type="button"
                    onClick={() => {
                      setIntervalUnit(preset.sec >= 60 ? "minutes" : "seconds");
                      handleIntervalChange(preset.sec);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      isSelected
                        ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-2xs"
                        : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 border border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
            <i className="ri-notification-off-line text-slate-400" />
            <span>Alert will only be triggered once upon publication.</span>
          </div>
        )}
      </div>

      {/* Audio Tone Selector */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
            Urgent Audio Alert Tone
          </label>
          <button
            type="button"
            onClick={handleTestCurrentSound}
            disabled={currentSound === "mute"}
            className="px-3 py-1 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 shadow-2xs transition-colors disabled:opacity-40 cursor-pointer flex items-center gap-1.5"
          >
            <i className="ri-play-circle-line text-xs text-[#253C7D] dark:text-blue-400" />
            <span>Test Tone</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {ALERT_SOUND_OPTIONS.map((sound) => {
            const isSelected = currentSound === sound.id;
            return (
              <button
                key={sound.id}
                type="button"
                onClick={() => handleSelectSound(sound.id)}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-3 ${
                  isSelected
                    ? "bg-white dark:bg-slate-800 border-[#253C7D] dark:border-blue-500 shadow-xs ring-2 ring-[#253C7D]/10 dark:ring-blue-500/20"
                    : "bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/80 hover:bg-white dark:hover:bg-slate-800"
                }`}
              >
                <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm shrink-0 ${
                  isSelected
                    ? "bg-[#253C7D] dark:bg-blue-600 text-white"
                    : "bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                }`}>
                  <i className={sound.icon} />
                </span>
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                  {sound.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Volume Slider */}
      {currentSound !== "mute" && (
        <div className="p-3.5 bg-slate-50/70 dark:bg-slate-800/50 rounded-xl border border-slate-200/80 dark:border-slate-700 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <i className="ri-volume-down-line text-slate-400 text-sm" />
              Chime Volume:
            </span>
            <span className="font-bold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800 px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700">
              {Math.round(currentVol * 100)}%
            </span>
          </div>
          <input
            type="range"
            min="0.1"
            max="1"
            step="0.05"
            value={currentVol}
            onChange={(e) => handleVolumeChange(Number(e.target.value))}
            className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-[#253C7D] dark:accent-blue-500"
          />
        </div>
      )}
    </div>
  );
};
