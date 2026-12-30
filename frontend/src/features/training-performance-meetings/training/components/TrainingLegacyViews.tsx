import { useUiText } from "@/hooks/useUiText";
import type { useTraining } from "../hooks/useTraining";
import { TrainingFilterBar } from "./TrainingFilterBar";
import { TrainingCalendarView } from "./views/TrainingCalendarView";
import { EnrollmentsTableView } from "./views/EnrollmentsTableView";
import { CertificatesGridView } from "./views/CertificatesGridView";

/** Schedule, enrollments and certification views (still on the legacy data hooks). */
export function TrainingLegacyViews({ training: t }: { training: ReturnType<typeof useTraining> }) {
  const $ui = useUiText();
  return (
    <>
      <TrainingFilterBar
        activeTab={t.activeTab}
        categories={t.categories}
        filterCategory={t.filterCategory}
        setFilterCategory={t.setFilterCategory}
        filterStatus={t.filterStatus}
        setFilterStatus={t.setFilterStatus}
        filterMonth={t.filterMonth}
        setFilterMonth={t.setFilterMonth}
        availableMonths={t.availableMonths}
        filterScope={t.filterScope}
        setFilterScope={t.setFilterScope}
        searchQuery={t.searchQuery}
        setSearchQuery={t.setSearchQuery}
      />
      {t.loading ? (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mb-3" />
          <p className="text-xs font-semibold text-muted-foreground">{$ui("Loading course curriculum & learner progress...")}</p>
        </div>
      ) : t.activeTab === "calendar" ? (
        <TrainingCalendarView
          courses={t.filteredCourses.length > 0 ? t.filteredCourses : t.courses}
          enrollments={t.filteredEnrollments.length > 0 ? t.filteredEnrollments : t.enrollments}
          canManage={t.canManage}
          onSelectCourse={t.setSelectedCourse}
          onEnroll={t.openEnroll}
          onNewCourse={(initialDate) => t.openNewCourse(initialDate)}
        />
      ) : t.activeTab === "enrollments" ? (
        <EnrollmentsTableView
          totalFiltered={t.filteredEnrollments.length}
          pagedEnrollments={t.pagedEnrollments}
          page={t.page}
          totalPages={t.enrollTotalPages}
          pageStart={t.enrollPageStart}
          pageEnd={t.enrollPageEnd}
          canManage={t.canManage}
          setPage={t.setPage}
          onUpdate={(id, updates) => {
            t.updateEnrollment(id, updates);
          }}
          onDelete={t.deleteEnrollment}
        />
      ) : (
        <CertificatesGridView certificates={t.certificates} />
      )}
    </>
  );
}
