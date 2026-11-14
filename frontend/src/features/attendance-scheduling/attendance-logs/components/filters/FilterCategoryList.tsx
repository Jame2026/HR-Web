import type { ActiveCategory } from "./filterFlyoutTypes";

interface Props {
  categories: { id: ActiveCategory; label: string; count: number; active: boolean }[];
  activeCategory: ActiveCategory;
  onSelect: (category: ActiveCategory) => void;
}

export function FilterCategoryList({ categories, activeCategory, onSelect }: Readonly<Props>) {
  return (
    <div className="w-36 py-1 bg-white dark:bg-slate-900">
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
                ? "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold"
                : "text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            }`}
          >
            <span className="flex items-center gap-1.5 min-w-0">
              <span className="truncate">{category.label}</span>
              {category.active && (
                <span className="px-1.5 py-0.2 bg-[#253C7D] text-white text-[10px] font-bold rounded-full leading-none shrink-0">
                  {category.count}
                </span>
              )}
            </span>
            <i className={`ri-arrow-left-s-fill text-xs transition-colors ${isActive ? "text-slate-500" : "text-slate-300 dark:text-slate-600"}`} />
          </button>
        );
      })}
    </div>
  );
}
