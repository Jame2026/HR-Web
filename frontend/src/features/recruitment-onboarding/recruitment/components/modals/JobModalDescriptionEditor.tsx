import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

const QUICK_EMOJIS = ["📢", "🎉", "🚨", "📅", "💡", "📌", "🎯", "⚠️", "🌟", "🏆"] as const;

interface JobModalDescriptionEditorProps {
  description?: string;
  descriptionInputRef: React.RefObject<HTMLTextAreaElement | null>;
  onInsertFormatting: (prefix: string, suffix?: string) => void;
  onInsertEmoji: (emoji: string) => void;
  onChange: (val: string) => void;
}

export const JobModalDescriptionEditor = memo(function JobModalDescriptionEditor({
  description = "",
  descriptionInputRef,
  onInsertFormatting,
  onInsertEmoji,
  onChange,
}: JobModalDescriptionEditorProps) {
  const $ui = useAppUiText();
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block">{$ui("Job Description & Requirements")}</label>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onInsertFormatting("**", "**")}
            className="px-1.5 py-0.5 rounded text-[11px] font-bold text-muted-foreground hover:bg-accent cursor-pointer"
            title={$ui("Bold")}
          >
            B
          </button>
          <button
            type="button"
            onClick={() => onInsertFormatting("*", "*")}
            className="px-1.5 py-0.5 rounded text-[11px] italic font-bold text-muted-foreground hover:bg-accent cursor-pointer"
            title={$ui("Italic")}
          >
            I
          </button>
          <button
            type="button"
            onClick={() => onInsertFormatting("\n- ")}
            className="px-1.5 py-0.5 rounded text-[11px] font-bold text-muted-foreground hover:bg-accent cursor-pointer"
            title={$ui("Bullet list")}
          >{$ui("• List")}</button>
          <div className="h-3 w-px bg-muted mx-0.5" />
          <div className="flex items-center gap-0.5">
            {QUICK_EMOJIS.slice(0, 5).map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => onInsertEmoji(em)}
                className="hover:scale-125 transition-transform text-xs cursor-pointer p-0.5"
              >
                {em}
              </button>
            ))}
          </div>
        </div>
      </div>
      <textarea
        ref={descriptionInputRef}
        rows={4}
        value={description}
        onChange={(e) => onChange(e.target.value)}
        placeholder={$ui("Key responsibilities, required qualifications, benefits...")}
        className="w-full px-3.5 py-2 bg-muted border border-border rounded-xl text-xs text-foreground focus:bg-white focus:outline-none focus:border-primary font-mono leading-relaxed resize-none"
      />
    </div>
  );
});
