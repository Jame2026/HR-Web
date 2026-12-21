import { useUiText } from "@/hooks/useUiText";
import { AppearanceSettings } from "./components/AppearanceSettings";

/** Browser preferences are available to every signed-in user. */
export default function PreferencesPage() {
  const tx = useUiText();
  return (
    <div className="min-h-screen bg-background p-3 sm:p-4 lg:p-5">
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">{tx("Settings")}</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{tx("Choose your font, language, and display mode for this browser.")}</p>
        </div>
        <AppearanceSettings />
      </div>
    </div>
  );
}
