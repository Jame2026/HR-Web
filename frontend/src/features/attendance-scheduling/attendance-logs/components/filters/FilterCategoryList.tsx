import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { ActiveCategory } from "./filterFlyoutTypes";

interface Props {
  categories: { id: ActiveCategory; label: string; count: number; active: boolean }[];
  activeCategory: ActiveCategory;
  onSelect: (category: ActiveCategory) => void;
}

export function FilterCategoryList({ categories, activeCategory, onSelect }: Readonly<Props>) {
  const $ui = useAppUiText();
  return (
    <div className="w-36 py-1 bg-white">
      {categories.map((category) => {
        const isActive = activeCategory === category.id;
        return (
          <button
            key={category.id}
            type="button"
            onMouseEnter={() => onSelect(category.id)}
            onClick={() => onSelect(category.id)}
            className={`w-full px-3 py-2 text-left flex items-center justify-between text-xs transition-colors cursor-pointer ${
              isActive
                ? "bg-muted text-foreground font-semibold"
                : "text-foreground hover:bg-accent"
            }`}
          >
            <span className="flex items-center gap-1.5 min-w-0">
              <span className="truncate">{$ui(category.label)}</span>
              {category.active && (
                <span className="px-1.5 py-0.2 bg-primary text-primary-foreground text-[10px] font-bold rounded-full leading-none shrink-0">
                  {category.count}
                </span>
              )}
            </span>
            <i className={`ri-arrow-left-s-fill text-xs transition-colors ${isActive ? "text-muted-foreground" : "text-slate-300 dark:text-foreground"}`} />
          </button>
        );
      })}
    </div>
  );
}
