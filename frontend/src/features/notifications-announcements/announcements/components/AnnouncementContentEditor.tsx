import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useRef } from "react";
import type { AnnouncementFormState } from "../types";
import { QUICK_EMOJIS } from "../constants";

interface AnnouncementContentEditorProps {
  form: AnnouncementFormState;
  setForm: React.Dispatch<React.SetStateAction<AnnouncementFormState>>;
}

export const AnnouncementContentEditor = memo(function AnnouncementContentEditor({
  form,
  setForm,
}: AnnouncementContentEditorProps) {
  const $ui = useAppUiText();
  const contentInputRef = useRef<HTMLTextAreaElement>(null);

  const handleInsertFormatting = (prefix: string, suffix: string = "") => {
    const textarea = contentInputRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const previousContent = form.content;
    const selectedText = previousContent.substring(start, end);
    const replacement = `${prefix}${selectedText || "text"}${suffix}`;
    const newContent = previousContent.substring(0, start) + replacement + previousContent.substring(end);
    setForm((prev) => ({ ...prev, content: newContent }));
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + prefix.length, start + prefix.length + (selectedText ? selectedText.length : 4));
    }, 0);
  };

  const handleInsertEmoji = (emoji: string) => {
    setForm((prev) => ({ ...prev, content: prev.content + " " + emoji }));
  };

  return (
    <div className="space-y-4">
      {/* Title */}
      <div>
        <label className="text-[11px] font-extrabold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Announcement Headline")}<span className="text-rose-500">*</span>
        </label>
        <input
          type="text"
          value={form.title}
          onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
          placeholder={$ui("e.g. Mandatory System Maintenance This Saturday...")}
          required
          className="w-full px-4 py-2.5 bg-muted hover:bg-white focus:bg-white border border-border rounded-xl text-xs sm:text-sm font-bold text-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 transition-all"
        />
      </div>

      {/* Urgent notice indicator */}
      {form.priority === "urgent" && (
        <div className="p-3.5 bg-rose-50/70 border border-rose-200/80 rounded-2xl flex items-center justify-between gap-3 animate-in fade-in duration-150">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center text-sm font-bold shrink-0">
              <i className="ri-alarm-warning-fill" />
            </span>
            <div className="min-w-0">
              <span className="text-xs font-bold text-rose-950 block">{$ui("Urgent Broadcast")}</span>
              <span className="text-[11px] text-rose-700/80 block truncate">{$ui("Uses the alert presentation style & sound tone configured in Settings → Notifications")}</span>
            </div>
          </div>
          <span className="text-[10px] font-extrabold px-2 py-1 rounded-lg bg-rose-600 text-white uppercase tracking-wider shrink-0 shadow-2xs">{$ui("Mandatory Sign-off")}</span>
        </div>
      )}

      {/* Content Editor with formatting toolbar */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-[11px] font-extrabold text-muted-foreground uppercase tracking-wider">{$ui("Announcement Message & Details")}<span className="text-rose-500">*</span>
          </label>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => handleInsertFormatting("**", "**")} className="px-2 py-1 bg-muted hover:bg-accent text-foreground text-[10px] font-bold rounded cursor-pointer">B</button>
            <button type="button" onClick={() => handleInsertFormatting("*", "*")} className="px-2 py-1 bg-muted hover:bg-accent text-foreground text-[10px] italic rounded cursor-pointer">I</button>
            <button type="button" onClick={() => handleInsertFormatting("\n• ")} className="px-2 py-1 bg-muted hover:bg-accent text-foreground text-[10px] rounded cursor-pointer">{$ui("• List")}</button>
          </div>
        </div>

        <textarea
          ref={contentInputRef}
          value={form.content}
          onChange={(e) => setForm((prev) => ({ ...prev, content: e.target.value }))}
          rows={6}
          placeholder={$ui("Type your company announcement or bulletin message here...")}
          required
          className="w-full p-3.5 bg-muted hover:bg-white focus:bg-white border border-border rounded-2xl text-xs text-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 transition-all font-sans leading-relaxed"
        />

        {/* Emoji Bar */}
        <div className="flex items-center gap-1.5 mt-2 overflow-x-auto pb-1">
          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider shrink-0">{$ui("Add:")}</span>
          {QUICK_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => handleInsertEmoji(emoji)}
              className="px-2 py-1 bg-muted hover:bg-accent text-xs rounded-lg transition-colors cursor-pointer shrink-0"
            >
              {emoji}
            </button>
          ))}
        </div>
      </div>

      {/* Pin toggle */}
      <label className="flex items-center gap-2.5 p-3 bg-muted rounded-xl border border-border cursor-pointer">
        <input
          type="checkbox"
          checked={form.pinned}
          onChange={(e) => setForm((prev) => ({ ...prev, pinned: e.target.checked }))}
          className="w-4 h-4 rounded text-primary focus:ring-primary/20 accent-primary cursor-pointer"
        />
        <div>
          <span className="text-xs font-bold text-foreground">{$ui("Pin Announcement to Top")}</span>
          <p className="text-[10px] text-muted-foreground">{$ui("Keep this notice pinned at the top of the feed for maximum visibility")}</p>
        </div>
      </label>
    </div>
  );
});
