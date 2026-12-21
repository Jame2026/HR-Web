import { useEffect, useLayoutEffect, useState } from "react";
import { useTheme } from "@/app/providers/ThemeContext";
import {
  getCustomFontName,
  resolveFontFamily,
  resolveFontLabel,
  systemFonts,
  toCustomFontValue,
  type SystemFont,
} from "@/app/providers/systemFont";
import { useUiText } from "@/hooks/useUiText";
import { Button } from "@/shared/components/ui/button";

const fontKeys = Object.keys(systemFonts) as SystemFont[];

function useFontFallback(font: string) {
  const [missing, setMissing] = useState<string | null>(null);
  useEffect(() => {
    if (font === "system" || font === "open-sans" || typeof FontFace === "undefined") return;
    let active = true;
    const family = resolveFontFamily(font).replaceAll('"', "");
    const face = new FontFace("FontCheck", `local("${family}")`);
    face.load().then(
      () => { if (active) setMissing(null); },
      () => { if (active) setMissing(font); },
    );
    return () => { active = false; };
  }, [font]);
  return missing === font;
}

export function FontSettings() {
  const ui = useUiText();
  const { systemFont, setSystemFont } = useTheme();
  const [draft, setDraft] = useState<string | null>(null);
  const [customInput, setCustomInput] = useState<string>(() => getCustomFontName(systemFont) ?? "");
  const [inputError, setInputError] = useState<string | null>(null);
  const selected = draft ?? systemFont;
  const fallback = useFontFallback(selected);
  const hasChanges = draft !== null && draft !== systemFont;

  useLayoutEffect(() => {
    if (!draft) return;
    const root = document.documentElement;
    root.style.setProperty("--font-preview", resolveFontFamily(draft));
    return () => { root.style.removeProperty("--font-preview"); };
  }, [draft]);

  function selectPreset(font: SystemFont) {
    setInputError(null);
    setDraft(font === systemFont ? null : font);
  }

  function applyCustomPreview() {
    const value = toCustomFontValue(customInput);
    if (!value) {
      setInputError(ui("Use letters, numbers, spaces, hyphens, or underscores (max 64 characters)."));
      return;
    }
    setInputError(null);
    setDraft(value === systemFont ? null : value);
  }

  function save() {
    if (!draft) return;
    setSystemFont(draft);
    setDraft(null);
  }

  function cancel() {
    setInputError(null);
    setDraft(null);
    setCustomInput(getCustomFontName(systemFont) ?? "");
  }

  function resetDefault() {
    setInputError(null);
    setCustomInput("");
    setSystemFont("aptos");
    setDraft(null);
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <fieldset>
        <legend className="text-base font-semibold">{ui("My font")}</legend>
        <p className="mt-1 text-xs text-muted-foreground">
          {ui("Applies only to your browser and does not change the font for other users.")}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {fontKeys.map(key => (
            <button key={key} type="button" aria-pressed={selected === key} onClick={() => selectPreset(key)}
              className="relative flex min-h-20 flex-col items-start justify-center rounded-xl border border-border px-4 py-3 text-left hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-primary aria-pressed:bg-primary/5">
              <span aria-hidden="true" className="text-2xl" style={{ fontFamily: `${systemFonts[key].family}, "Open Sans", sans-serif` }}>Aa</span>
              <span className="text-sm font-medium">{ui(systemFonts[key].label)}</span>
              {selected === key && <i aria-hidden="true" className="ri-checkbox-circle-fill absolute right-3 top-2 text-lg text-primary" />}
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label htmlFor="custom-font-input" className="text-xs font-medium text-muted-foreground">
              {ui("Custom font name")}
            </label>
            <input
              id="custom-font-input"
              type="text"
              value={customInput}
              maxLength={64}
              placeholder={ui("e.g. Inter, Roboto, Hanuman")}
              onChange={(event) => {
                setCustomInput(event.target.value);
                if (inputError) setInputError(null);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  applyCustomPreview();
                }
              }}
              className="mt-1 h-9 w-full rounded-lg border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <Button type="button" variant="outline" onClick={applyCustomPreview}>
            {ui("Preview")}
          </Button>
        </div>

        {inputError && <p role="alert" className="mt-2 text-xs text-destructive">{inputError}</p>}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/50 px-4 py-3">
          <span className="text-lg" style={{ fontFamily: `${resolveFontFamily(selected)}, "Open Sans", sans-serif` }}>
            Aa Bb Cc · 123 · <span lang="km">ក ខ គ</span>
          </span>
          <span className="text-xs text-muted-foreground">
            {resolveFontLabel(selected)}
            {fallback ? ` · ${ui("Not installed on this device; Open Sans is used instead.")}` : ""}
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            {systemFont !== "aptos" && !hasChanges && (
              <Button type="button" variant="ghost" size="sm" onClick={resetDefault}>
                {ui("Reset to default")}
              </Button>
            )}
          </div>
          {hasChanges && (
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" onClick={cancel}>{ui("Cancel")}</Button>
              <Button type="button" onClick={save}>{ui("Save for me")}</Button>
            </div>
          )}
        </div>
      </fieldset>
    </section>
  );
}
