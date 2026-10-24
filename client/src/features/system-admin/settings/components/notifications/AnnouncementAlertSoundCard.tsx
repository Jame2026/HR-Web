import React, { useState } from "react";
import { toast } from "@/components/Toast";
import {
  ALERT_SOUND_OPTIONS,
  type AlertSoundType,
  getStoredAlertSound,
  setStoredAlertSound,
  getStoredAlertVolume,
  setStoredAlertVolume,
  playAnnouncementAlertSound,
} from "@/lib/alertSounds";
import {
  ANNOUNCEMENT_PRIORITY_TIERS,
  type AnnouncementPriorityTier,
  getStoredAlertIntervalSeconds,
  setStoredAlertIntervalSeconds,
} from "@/lib/announcementAlertTypes";
import { UrgentAlertSoundConfig } from "./UrgentAlertSoundConfig";

interface AnnouncementAlertSoundCardProps {
  getVal: (key: string) => string;
  updateValue: (key: string, value: string) => void;
}

export const AnnouncementAlertSoundCard: React.FC<AnnouncementAlertSoundCardProps> = ({
  getVal,
  updateValue,
}) => {
  const [activeTier, setActiveTier] = useState<AnnouncementPriorityTier>("urgent");

  const currentSound = (getVal("announcement_alert_sound") || getStoredAlertSound()) as AlertSoundType;
  const currentVol = Number(getVal("announcement_alert_volume") || getStoredAlertVolume());
  const currentIntervalSec = Number(getVal("announcement_alert_interval_sec") || getStoredAlertIntervalSeconds());
  const [intervalUnit, setIntervalUnit] = useState<"seconds" | "minutes">(
    currentIntervalSec >= 60 && currentIntervalSec % 60 === 0 ? "minutes" : "seconds"
  );

  const handleIntervalChange = (sec: number) => {
    updateValue("announcement_alert_interval_sec", String(sec));
    setStoredAlertIntervalSeconds(sec);
  };

  const handleSelectSound = (soundId: AlertSoundType) => {
    updateValue("announcement_alert_sound", soundId);
    setStoredAlertSound(soundId);
    playAnnouncementAlertSound(soundId, currentVol);
  };

  const handleVolumeChange = (vol: number) => {
    updateValue("announcement_alert_volume", String(vol));
    setStoredAlertVolume(vol);
  };

  const handleTestCurrentSound = () => {
    playAnnouncementAlertSound(currentSound, currentVol);
    toast("Playing Sample", `Previewing "${ALERT_SOUND_OPTIONS.find((s) => s.id === currentSound)?.label}"`, "info");
  };

  const currentTierConfig = ANNOUNCEMENT_PRIORITY_TIERS.find((t) => t.id === activeTier) || ANNOUNCEMENT_PRIORITY_TIERS[2];

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs overflow-hidden">
      {/* Header */}
      <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between flex-wrap gap-4 bg-slate-50/50 dark:bg-slate-900/50">
        <div className="flex items-center gap-3">
          <span className="w-8 h-8 rounded-xl bg-[#253C7D]/10 dark:bg-blue-950/60 text-[#253C7D] dark:text-blue-400 flex items-center justify-center text-base shrink-0 font-bold">
            <i className="ri-notification-3-line" />
          </span>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Announcement Alert Rules &amp; Audio Tone
          </h3>
        </div>

        {/* Severity Tier Selector Tabs */}
        <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200/60 dark:border-slate-700">
          {ANNOUNCEMENT_PRIORITY_TIERS.map((tier) => {
            const isSelected = activeTier === tier.id;
            return (
              <button
                key={tier.id}
                type="button"
                onClick={() => setActiveTier(tier.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  isSelected
                    ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${tier.dotColor}`} />
                <span>{tier.badge}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tier Details Body */}
      <div className="p-6 space-y-6">
        {/* Tier Info Card */}
        <div className="p-3 px-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200 flex items-center justify-center text-sm shrink-0">
              <i className={activeTier === "urgent" ? "ri-alarm-warning-line text-rose-600" : activeTier === "priority" ? "ri-flashlight-line text-amber-600" : "ri-information-line text-blue-600"} />
            </span>
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
              {currentTierConfig.label}
            </span>
          </div>
          <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-md border ${
            activeTier === "urgent"
              ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950 dark:text-rose-300"
              : activeTier === "priority"
              ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950 dark:text-amber-300"
              : "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300"
          }`}>
            {activeTier === "urgent" ? "Mandatory Acknowledgment" : "Optional Informational"}
          </span>
        </div>

        {/* NORMAL TIER SETTINGS */}
        {activeTier === "normal" && (
          <div className="bg-slate-50/70 dark:bg-slate-800/40 rounded-xl p-4 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <i className="ri-volume-mute-line text-slate-400" />
              Audio Chime &amp; Screen Interruptions
            </span>
            <span className="font-bold text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700">
              Silent Feed Only
            </span>
          </div>
        )}

        {/* PRIORITY TIER SETTINGS */}
        {activeTier === "priority" && (
          <div className="bg-slate-50/70 dark:bg-slate-800/50 rounded-xl border border-slate-200/80 dark:border-slate-700 p-4 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
              Audio Tone
            </span>
            <button
              type="button"
              onClick={() => playAnnouncementAlertSound("bell")}
              className="text-xs font-bold text-[#253C7D] dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer bg-white dark:bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700"
            >
              <i className="ri-play-circle-line" />
              <span>Crystal Bell</span>
            </button>
          </div>
        )}

        {/* URGENT TIER SETTINGS */}
        {activeTier === "urgent" && (
          <UrgentAlertSoundConfig
            currentIntervalSec={currentIntervalSec}
            intervalUnit={intervalUnit}
            setIntervalUnit={setIntervalUnit}
            handleIntervalChange={handleIntervalChange}
            currentSound={currentSound}
            handleSelectSound={handleSelectSound}
            handleTestCurrentSound={handleTestCurrentSound}
            currentVol={currentVol}
            handleVolumeChange={handleVolumeChange}
          />
        )}
      </div>
    </div>
  );
};
