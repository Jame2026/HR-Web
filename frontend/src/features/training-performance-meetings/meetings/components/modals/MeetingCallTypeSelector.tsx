import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface MeetingCallTypeSelectorProps {
  selectedType: "video" | "audio";
  onSelectType: (type: "video" | "audio") => void;
}

export const MeetingCallTypeSelector = memo(function MeetingCallTypeSelector({
  selectedType,
  onSelectType,
}: MeetingCallTypeSelectorProps) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-1.5">
      <label className="text-[11px] font-bold text-foreground block">{$ui("Choose one (Video or Audio)")}</label>

      <div className="flex items-center gap-3">
        {/* Video Option */}
        <button
          type="button"
          onClick={() => onSelectType("video")}
          className={`flex flex-col items-center justify-center gap-1 w-16 h-16 rounded-2xl border-2 transition-all cursor-pointer select-none active:scale-95 ${
            selectedType === "video"
              ? "border-primary bg-primary/10 dark:border-sky-400 dark:bg-sky-400/15 text-primary dark:text-sky-300 shadow-sm"
              : "border-border bg-white text-muted-foreground hover:border-input dark:hover:border-slate-600"
          }`}
        >
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-lg ${
            selectedType === "video"
              ? "bg-primary text-primary-foreground dark:bg-sky-400 dark:text-slate-950 shadow-xs"
              : "bg-muted text-foreground"
          }`}>
            <i className="ri-video-line" />
          </div>
          <span className="text-[10.5px] font-bold">{$ui("Video")}</span>
        </button>

        {/* Audio Option */}
        <button
          type="button"
          onClick={() => onSelectType("audio")}
          className={`flex flex-col items-center justify-center gap-1 w-16 h-16 rounded-2xl border-2 transition-all cursor-pointer select-none active:scale-95 ${
            selectedType === "audio"
              ? "border-primary bg-primary/10 dark:border-sky-400 dark:bg-sky-400/15 text-primary dark:text-sky-300 shadow-sm"
              : "border-border bg-white text-muted-foreground hover:border-input dark:hover:border-slate-600"
          }`}
        >
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-lg ${
            selectedType === "audio"
              ? "bg-primary text-primary-foreground dark:bg-sky-400 dark:text-slate-950 shadow-xs"
              : "bg-muted text-foreground"
          }`}>
            <i className="ri-mic-line" />
          </div>
          <span className="text-[10.5px] font-bold">{$ui("Audio")}</span>
        </button>
      </div>
    </div>
  );
});
