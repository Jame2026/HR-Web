import { useUiText } from "@/hooks/useUiText";
import type { Catalog } from "../../hooks/useCatalog";
import { CatalogFilters } from "./CatalogFilters";
import { CatalogMessage, CatalogSkeleton } from "./CatalogStates";
import { ComingUpPanel } from "./ComingUpPanel";
import { CourseCard } from "./CourseCard";
import { catalogStyles } from "./styles";

interface CatalogViewProps {
  catalog: Catalog;
  canManage: boolean;
  onNewCourse: () => void;
  onOpenSchedule: () => void;
}

export function CatalogView({ catalog, canManage, onNewCourse, onOpenSchedule }: CatalogViewProps) {
  const $ui = useUiText();
  const { data, error, visible } = catalog;

  if (!data) {
    return error
      ? <CatalogMessage tone="error" title={$ui("Could not load the courses")} actionLabel={$ui("Retry")} onAction={catalog.retry} />
      : <CatalogSkeleton />;
  }
  if (data.courses.length === 0) {
    return canManage
      ? <CatalogMessage title={$ui("Set up your first training course")} actionLabel={$ui("Create a course")} onAction={onNewCourse} />
      : <CatalogMessage title={$ui("No training courses yet")} />;
  }
  return (
    <div className="space-y-4">
      <CatalogFilters
        search={catalog.search}
        onSearchChange={catalog.setSearch}
        category={catalog.category}
        onCategoryChange={catalog.setCategory}
      />
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
        {visible.length === 0 ? (
          <CatalogMessage title={$ui("No courses match this search")} actionLabel={$ui("Clear")} onAction={catalog.clearFilters} />
        ) : (
          <div className={catalogStyles.grid}>
            {visible.map((course) => <CourseCard key={course.id} course={course} />)}
          </div>
        )}
        <ComingUpPanel courses={data.courses} onOpenSchedule={onOpenSchedule} />
      </div>
    </div>
  );
}
