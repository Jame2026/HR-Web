import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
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
} from "../alertSounds";
import {
  ANNOUNCEMENT_PRIORITY_TIERS,
  type AnnouncementPriorityTier,
  getStoredAlertIntervalSeconds,
  setStoredAlertIntervalSeconds,
} from "../announcementAlertTypes";
import { UrgentAlertSoundConfig } from "./UrgentAlertSoundConfig";

interface AnnouncementAlertSoundCardProps {
  getVal: (key: string) => string;
  updateValue: (key: string, value: string) => void;
}

export const AnnouncementAlertSoundCard: React.FC<AnnouncementAlertSoundCardProps> = ({
  getVal,
  updateValue,
}) => {
  const $ui = useAppUiText();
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
    toast(appUiText("Playing Sample"), appUiText("Previewing \"{{value0}}\"", { value0: (ALERT_SOUND_OPTIONS.find((s) => s.id === currentSound)?.label) }), "info");
  };

  const currentTierConfig = ANNOUNCEMENT_PRIORITY_TIERS.find((t) => t.id === activeTier) || ANNOUNCEMENT_PRIORITY_TIERS[2];

  return (
    <div className="bg-white rounded-2xl border border-border shadow-2xs overflow-hidden">
      {/* Header */}
      <div className="p-6 border-b border-border flex items-center justify-between flex-wrap gap-4 bg-muted">
        <div className="flex items-center gap-3">
          <span className="w-8 h-8 rounded-xl bg-primary/10 dark:bg-blue-950/60 text-primary dark:text-blue-400 flex items-center justify-center text-base shrink-0 font-bold">
            <i className="ri-notification-3-line" />
          </span>
          <h3 className="text-sm font-bold text-foreground">{$ui("Announcement Alert Rules & Audio Tone")}</h3>
        </div>

        {/* Severity Tier Selector Tabs */}
        <div className="flex items-center bg-muted p-1 rounded-xl border border-border">
          {ANNOUNCEMENT_PRIORITY_TIERS.map((tier) => {
            const isSelected = activeTier === tier.id;
            return (
              <button
                key={tier.id}
                type="button"
                onClick={() => setActiveTier(tier.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  isSelected
                    ? "bg-white text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground dark:hover:text-white"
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
        <div className="p-3 px-4 rounded-xl bg-muted border border-border flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-white border border-border text-foreground flex items-center justify-center text-sm shrink-0">
              <i className={activeTier === "urgent" ? "ri-alarm-warning-line text-rose-600" : activeTier === "priority" ? "ri-flashlight-line text-amber-600" : "ri-information-line text-blue-600"} />
            </span>
            <span className="text-xs font-bold text-foreground">
              {$ui(currentTierConfig.label)}
            </span>
          </div>
          <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-md border ${
            activeTier === "urgent"
              ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950 dark:text-rose-300"
              : activeTier === "priority"
              ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950 dark:text-amber-300"
              : "bg-muted text-foreground border-border dark:bg-slate-800 dark:text-slate-300"
          }`}>
            {activeTier === "urgent" ? $ui("Mandatory Acknowledgment") : $ui("Optional Informational")}
          </span>
        </div>

        {/* NORMAL TIER SETTINGS */}
        {activeTier === "normal" && (
          <div className="bg-muted rounded-xl p-4 border border-border flex items-center justify-between text-xs">
            <span className="font-semibold text-foreground flex items-center gap-1.5">
              <i className="ri-volume-mute-line text-muted-foreground" />{$ui("Audio Chime & Screen Interruptions")}</span>
            <span className="font-bold text-muted-foreground bg-white px-2.5 py-1 rounded-lg border border-border">{$ui("Silent Feed Only")}</span>
          </div>
        )}

        {/* PRIORITY TIER SETTINGS */}
        {activeTier === "priority" && (
          <div className="bg-muted rounded-xl border border-border p-4 flex items-center justify-between">
            <span className="text-xs font-bold text-foreground">{$ui("Audio Tone")}</span>
            <button
              type="button"
              onClick={() => playAnnouncementAlertSound("bell")}
              className="text-xs font-bold text-primary dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer bg-white px-2.5 py-1 rounded-lg border border-border"
            >
              <i className="ri-play-circle-line" />
              <span>{$ui("Crystal Bell")}</span>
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
