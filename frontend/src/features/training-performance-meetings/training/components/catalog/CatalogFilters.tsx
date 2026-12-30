import { useUiText } from "@/hooks/useUiText";
import type { CourseCategory } from "../../api/types";
import { CATEGORIES } from "./categories";
import { catalogStyles } from "./styles";

interface CatalogFiltersProps {
  search: string;
  onSearchChange: (value: string) => void;
  category: CourseCategory | null;
  onCategoryChange: (value: CourseCategory | null) => void;
}

export function CatalogFilters({ search, onSearchChange, category, onCategoryChange }: CatalogFiltersProps) {
  const $ui = useUiText();
  const chips = [null, ...CATEGORIES];
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
      <div className="relative lg:w-72">
        <i className={`ri-search-line absolute left-3 top-1/2 -translate-y-1/2 ${catalogStyles.muted}`} aria-hidden="true" />
        <input
          type="search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder={$ui("Search by title")}
          aria-label={$ui("Search by title")}
          className={`${catalogStyles.input} pl-9 pr-3`}
        />
      </div>
      <div role="group" aria-label={$ui("Category")} className="flex flex-wrap gap-2">
        {chips.map((chip) => (
          <button
            key={chip ?? "all"}
            type="button"
            aria-pressed={category === chip}
            onClick={() => onCategoryChange(chip)}
            className={category === chip ? catalogStyles.primaryButton : catalogStyles.secondaryButton}
          >
            {$ui(chip ?? "All")}
          </button>
        ))}
      </div>
    </div>
  );
}
