import { useEffect, useLayoutEffect, useState } from "react";
import { useTheme } from "@/app/providers/ThemeContext";
import { systemFonts, type SystemFont } from "@/app/providers/systemFont";
import { useUiText } from "@/hooks/useUiText";
import { saveSystemSettings } from "@/shared/lib/systemSettingsClient";
import { Button } from "@/shared/components/ui/button";

const fontKeys = Object.keys(systemFonts) as SystemFont[];

function useFontFallback(font: SystemFont) {
  const [missing, setMissing] = useState<SystemFont | null>(null);
  useEffect(() => {
    if (font === "system" || font === "open-sans" || typeof FontFace === "undefined") return;
    let active = true;
    const face = new FontFace("FontCheck", `local("${systemFonts[font].family}")`);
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
  const [draft, setDraft] = useState<SystemFont | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const selected = draft ?? systemFont;
  const fallback = useFontFallback(selected);

  useLayoutEffect(() => {
    if (!draft) return;
    const root = document.documentElement;
    root.style.setProperty("--font-preview", systemFonts[draft].family);
    return () => { root.style.removeProperty("--font-preview"); };
  }, [draft]);

  function select(font: SystemFont) {
    setFailed(false);
    setDraft(font === systemFont ? null : font);
  }

  async function save() {
    if (!draft || saving) return;
    setSaving(true);
    setFailed(false);
    const { error } = await saveSystemSettings(
      [{ key: "font_family", value: draft, type: "string" }],
      AbortSignal.timeout(15000),
    );
    setSaving(false);
    if (error) {
      setFailed(true);
      return;
    }
    setSystemFont(draft);
    setDraft(null);
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <fieldset disabled={saving} aria-busy={saving}>
        <legend className="text-base font-semibold">{ui("System font")}</legend>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {fontKeys.map(key => (
            <button key={key} type="button" aria-pressed={selected === key} onClick={() => select(key)}
              className="relative flex min-h-20 flex-col items-start justify-center rounded-xl border border-border px-4 py-3 text-left hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-primary aria-pressed:bg-primary/5">
              <span aria-hidden="true" className="text-2xl" style={{ fontFamily: `${systemFonts[key].family}, "Open Sans", sans-serif` }}>Aa</span>
              <span className="text-sm font-medium">{ui(systemFonts[key].label)}</span>
              {selected === key && <i aria-hidden="true" className="ri-checkbox-circle-fill absolute right-3 top-2 text-lg text-primary" />}
            </button>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/50 px-4 py-3">
          <span className="text-lg">Aa Bb Cc · 123 · <span lang="km">ក ខ គ</span></span>
          {fallback && <span role="status" className="text-xs text-muted-foreground">{ui("This device uses Open Sans instead.")}</span>}
        </div>
        {failed && <p role="alert" className="mt-3 text-sm text-destructive">{ui("Save failed")}</p>}
        {draft && (
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => select(systemFont)}>{ui("Cancel")}</Button>
            <Button type="button" onClick={save}>{ui(saving ? "Saving..." : "Save for everyone")}</Button>
          </div>
        )}
      </fieldset>
    </section>
  );
}
