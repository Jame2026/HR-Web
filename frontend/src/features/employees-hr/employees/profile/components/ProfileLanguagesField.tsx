import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState } from "react";

interface ProfileLanguagesFieldProps {
  languages: string[];
  setLanguages: React.Dispatch<React.SetStateAction<string[]>>;
}

const COMMON_LANG_SUGGESTIONS = [
  "English (Fluent)",
  "Khmer (Native)",
  "Chinese (Mandarin)",
  "French",
  "Vietnamese",
  "Thai",
];

export function ProfileLanguagesField({
  languages,
  setLanguages,
}: ProfileLanguagesFieldProps) {
  const $ui = useAppUiText();
  const [langInput, setLangInput] = useState("");

  const handleAddLanguage = (text?: string) => {
    const val = (text || langInput).trim().replace(/,/g, "");
    if (val && !languages.includes(val)) {
      setLanguages([...languages, val]);
      if (!text) setLangInput("");
    }
  };

  const handleKeyDownLanguage = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      handleAddLanguage();
    }
  };

  const handleRemoveLanguage = (langToRemove: string) => {
    setLanguages(languages.filter((l) => l !== langToRemove));
  };

  return (
    <div className="pt-5 border-t border-border">
      <label className="text-[12px] font-bold text-foreground block mb-2">{$ui("Languages Spoken & Fluency")}</label>

      <div className="flex flex-wrap gap-2 mb-3">
        {languages.map((lang) => (
          <span
            key={lang}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200/70 shadow-2xs transition-all hover:bg-emerald-100"
          >
            <i className="ri-translate-2 text-[12px]"></i>
            <span>{lang}</span>
            <button
              type="button"
              onClick={() => handleRemoveLanguage(lang)}
              className="hover:text-rose-600 transition-colors cursor-pointer text-[13px]"
            >
              <i className="ri-close-line"></i>
            </button>
          </span>
        ))}
        {languages.length === 0 && (
          <span className="text-[12px] text-muted-foreground italic py-1">{$ui("No languages added yet.")}</span>
        )}
      </div>

      <div className="flex gap-2 mb-2">
        <input
          type="text"
          value={langInput}
          onChange={(e) => setLangInput(e.target.value)}
          onKeyDown={handleKeyDownLanguage}
          placeholder={$ui("e.g. English (Fluent), Khmer (Native)...")}
          className="flex-1 px-4 py-2 bg-muted border border-border rounded-xl text-[13px] text-foreground focus:outline-none focus:border-primary focus:bg-white"
        />
        <button
          type="button"
          onClick={() => handleAddLanguage()}
          className="px-4 py-2 bg-muted hover:bg-accent text-foreground font-semibold rounded-xl text-[12px] cursor-pointer transition-colors"
        >{$ui("+ Add")}</button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        <span className="text-[11px] text-muted-foreground font-medium mr-1">{$ui("Quick Add:")}</span>
        {COMMON_LANG_SUGGESTIONS.filter((l) => !languages.includes(l)).slice(0, 4).map((suggested) => (
          <button
            key={suggested}
            type="button"
            onClick={() => handleAddLanguage(suggested)}
            className="px-2 py-0.5 rounded-lg bg-muted hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-200 text-foreground text-[11px] border border-border transition-colors cursor-pointer"
          >
            + {suggested}
          </button>
        ))}
      </div>
    </div>
  );
}
