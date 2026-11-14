import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useTheme } from "@/app/providers/ThemeContext";

export function AppearanceSettings() {
  const $ui = useAppUiText();
  const { theme, setTheme } = useTheme();

  return (
    <div className="w-full space-y-6">
      <div>
        <label className="text-[12px] font-semibold text-foreground uppercase tracking-wider">{$ui("Display Mode")}</label>
        <div className="grid grid-cols-2 gap-3 mt-2">
          {[
            { key: "light", label: "Light", icon: "ri-sun-line" },
            { key: "dark", label: "Dark", icon: "ri-moon-line" },
          ].map((option) => (
            <button
              key={option.key}
              type="button"
              onClick={() => setTheme(option.key as "light" | "dark")}
              className={`flex items-center justify-center gap-2 px-4 py-3 rounded-lg border text-[13px] font-semibold transition-colors cursor-pointer ${
                theme === option.key
                  ? "border-primary bg-primary dark:bg-blue-600 dark:border-blue-500 text-primary-foreground shadow-xs"
                  : "border-border bg-muted text-foreground hover:bg-accent"
              }`}
            >
              <i className={`${option.icon} text-base`} />
              {$ui(option.label)}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-muted-foreground mt-2">{$ui("This preference is saved on this browser and applies across the system.")}</p>
      </div>
    </div>
  );
}
