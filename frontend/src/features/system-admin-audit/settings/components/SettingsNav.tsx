import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { SETTINGS_SECTIONS } from "../constants";
import { usePermissions } from "@/features/auth";

interface SettingsNavProps {
  active: string;
  onChange: (key: string) => void;
}

export function SettingsNav({ active, onChange }: SettingsNavProps) {
  const $ui = useAppUiText();
  const { isAdmin, can } = usePermissions();

  const visibleSections = SETTINGS_SECTIONS.filter((s) => {
    if (s.key === "branches") return can("branches");
    if (s.key === "permissions") return isAdmin;
    return true;
  });

  return (
    <div className="flex gap-2 mb-6 flex-wrap">
      {visibleSections.map((s) => (
        <button
          key={s.key}
          onClick={() => onChange(s.key)}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
            active === s.key
              ? "bg-primary dark:bg-blue-600 text-primary-foreground shadow-xs"
              : "bg-muted text-foreground hover:bg-accent"
          }`}
        >
          {s.icon && <i className={`${s.icon} text-sm`} />}
          <span>{$ui(s.label)}</span>
        </button>
      ))}
    </div>
  );
}
