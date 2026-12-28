import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { ChevronDown, Search } from "lucide-react";
import { MODULE_CATEGORIES, type PermissionModule } from "./moduleCatalog";

interface PermissionSidebarProps {
  totalModules: number;
  modules: PermissionModule[];
  selectedKey: string | undefined;
  dirtyKeys: Set<string>;
  search: string;
  category: string;
  onSearch: (value: string) => void;
  onCategory: (value: string) => void;
  onSelect: (key: string) => void;
}

const FIELD =
  "h-10 w-full rounded-[8px] border border-border bg-background text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

export function PermissionSidebar({
  totalModules,
  modules,
  selectedKey,
  dirtyKeys,
  search,
  category,
  onSearch,
  onCategory,
  onSelect,
}: Readonly<PermissionSidebarProps>) {
  const $ui = useAppUiText();

  return (
    <aside className="flex min-h-0 flex-col gap-3 rounded-[12px] border border-border bg-background p-4">
      <div className="flex items-center gap-3">
        <h3 className="text-lg font-medium text-foreground">{$ui("Modules")}</h3>
        <span className="rounded-full bg-muted px-3 py-0.5 text-[13px] text-muted-foreground">
          {$ui("{{value0}} modules", { value0: totalModules })}
        </span>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" strokeWidth={1.5} aria-hidden />
        <input
          type="search"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder={$ui("Search permissions")}
          aria-label={$ui("Search permissions")}
          className={`${FIELD} pl-9 pr-3`}
        />
      </div>

      <div className="relative">
        <select
          value={category}
          onChange={(e) => onCategory(e.target.value)}
          aria-label={$ui("All categories")}
          className={`${FIELD} cursor-pointer appearance-none pl-3 pr-9`}
        >
          <option value="all">{$ui("All categories")}</option>
          {MODULE_CATEGORIES.map((name) => (
            <option key={name} value={name}>{$ui(name)}</option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" strokeWidth={1.5} aria-hidden />
      </div>

      {modules.length === 0 && (
        <p className="py-6 text-center text-[13px] text-muted-foreground">{$ui("No permissions match your search.")}</p>
      )}

      {/* Phones: the list becomes a dropdown. */}
      {modules.length > 0 && (
        <select
          value={selectedKey}
          onChange={(e) => onSelect(e.target.value)}
          aria-label={$ui("Modules")}
          className={`${FIELD} px-3 md:hidden`}
        >
          {modules.map((mod) => (
            <option key={mod.key} value={mod.key}>
              {$ui(mod.label)}{dirtyKeys.has(mod.key) ? " •" : ""}
            </option>
          ))}
        </select>
      )}

      <nav className="hidden min-h-0 flex-1 space-y-1 overflow-y-auto md:block" aria-label={$ui("Modules")}>
        {modules.map((mod) => {
          const selected = mod.key === selectedKey;
          const Icon = mod.icon;
          return (
            <button
              key={mod.key}
              type="button"
              aria-current={selected ? "true" : undefined}
              onClick={() => onSelect(mod.key)}
              className={`flex min-h-[42px] w-full cursor-pointer items-center gap-3 rounded-[8px] px-3 text-left text-sm transition-colors ${
                selected
                  ? "bg-[#EFF6FF] font-medium text-primary dark:bg-blue-950/50"
                  : "text-foreground hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <Icon className="size-[18px] shrink-0" strokeWidth={1.5} aria-hidden />
              <span className="min-w-0 flex-1 truncate">{$ui(mod.label)}</span>
              {dirtyKeys.has(mod.key) && (
                <span className="size-2 shrink-0 rounded-full bg-amber-500" title={$ui("Unsaved changes")} />
              )}
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
