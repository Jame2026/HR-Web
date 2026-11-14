import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { ALERT_SOUND_OPTIONS, type AlertSoundType } from "../alertSounds";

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
  const $ui = useAppUiText();
  return (
    <div className="space-y-6">
      {/* Reminder Interval Input */}
      <div className="p-4 bg-muted rounded-xl border border-border space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <span className="text-xs font-bold text-foreground block">{$ui("Reminder Interval (Repeat Until Acknowledged)")}</span>

          {/* Unit Switcher */}
          <div className="flex items-center bg-white p-0.5 rounded-lg border border-border self-start sm:self-auto">
            <button
              type="button"
              onClick={() => {
                if (currentIntervalSec === 0) handleIntervalChange(30);
                else if (intervalUnit === "minutes") handleIntervalChange(Math.max(5, Math.round(currentIntervalSec)));
                setIntervalUnit("seconds");
              }}
              className={`px-2.5 py-1 text-xs font-bold rounded-md transition-all cursor-pointer ${
                intervalUnit === "seconds" && currentIntervalSec > 0
                  ? "bg-primary dark:bg-blue-600 text-primary-foreground shadow-2xs"
                  : "text-foreground hover:text-foreground"
              }`}
            >{$ui("Seconds")}</button>
            <button
              type="button"
              onClick={() => {
                if (currentIntervalSec === 0) handleIntervalChange(60);
                setIntervalUnit("minutes");
              }}
              className={`px-2.5 py-1 text-xs font-bold rounded-md transition-all cursor-pointer ${
                intervalUnit === "minutes" && currentIntervalSec > 0
                  ? "bg-primary dark:bg-blue-600 text-primary-foreground shadow-2xs"
                  : "text-foreground hover:text-foreground"
              }`}
            >{$ui("Minutes")}</button>
            <button
              type="button"
              onClick={() => handleIntervalChange(0)}
              className={`px-2.5 py-1 text-xs font-bold rounded-md transition-all cursor-pointer ${
                currentIntervalSec === 0
                  ? "bg-primary dark:bg-blue-600 text-primary-foreground shadow-2xs"
                  : "text-foreground hover:text-foreground"
              }`}
            >{$ui("Once Only")}</button>
          </div>
        </div>

        {/* Input Field + Presets */}
        {currentIntervalSec > 0 ? (
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
            <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-input w-full sm:w-56 shadow-2xs">
              <span className="text-xs font-semibold text-muted-foreground shrink-0">{$ui("Every")}</span>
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
                className="w-full text-sm font-bold text-foreground bg-transparent focus:outline-none"
              />
              <span className="text-xs font-semibold text-foreground shrink-0">
                {intervalUnit === "minutes" ? $ui("min(s)") : $ui("sec(s)")}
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
                        ? "bg-slate-900 dark:bg-white text-white dark:text-foreground shadow-2xs"
                        : "bg-white text-foreground hover:bg-accent border border-border"
                    }`}
                  >
                    {$ui(preset.label)}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="p-2.5 bg-white rounded-xl border border-border text-xs text-foreground flex items-center gap-2">
            <i className="ri-notification-off-line text-muted-foreground" />
            <span>{$ui("Alert will only be triggered once upon publication.")}</span>
          </div>
        )}
      </div>

      {/* Audio Tone Selector */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-bold text-foreground uppercase tracking-wider">{$ui("Urgent Audio Alert Tone")}</label>
          <button
            type="button"
            onClick={handleTestCurrentSound}
            disabled={currentSound === "mute"}
            className="px-3 py-1 bg-white hover:bg-accent text-foreground text-xs font-bold rounded-lg border border-border shadow-2xs transition-colors disabled:opacity-40 cursor-pointer flex items-center gap-1.5"
          >
            <i className="ri-play-circle-line text-xs text-primary dark:text-blue-400" />
            <span>{$ui("Test Tone")}</span>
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
                    ? "bg-white border-primary dark:border-blue-500 shadow-xs ring-2 ring-primary/10 dark:ring-blue-500/20"
                    : "bg-muted border-border hover:bg-white dark:hover:bg-slate-800"
                }`}
              >
                <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm shrink-0 ${
                  isSelected
                    ? "bg-primary dark:bg-blue-600 text-primary-foreground"
                    : "bg-slate-200/80 dark:bg-slate-700 text-foreground"
                }`}>
                  <i className={sound.icon} />
                </span>
                <span className="text-xs font-bold text-foreground truncate">
                  {$ui(sound.label)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Volume Slider */}
      {currentSound !== "mute" && (
        <div className="p-3.5 bg-muted rounded-xl border border-border space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-foreground flex items-center gap-1.5">
              <i className="ri-volume-down-line text-muted-foreground text-sm" />{$ui("Chime Volume:")}</span>
            <span className="font-bold text-foreground bg-white px-2 py-0.5 rounded-md border border-border">
              {$ui(Math.round(currentVol * 100))}%
            </span>
          </div>
          <input
            type="range"
            min="0.1"
            max="1"
            step="0.05"
            value={currentVol}
            onChange={(e) => handleVolumeChange(Number(e.target.value))}
            className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-primary dark:accent-blue-500"
          />
        </div>
      )}
    </div>
  );
};
