import { useUiText } from "@/hooks/useUiText";
import { useBranchScope } from "@/context/BranchContext";
import { PartnerBranchPrivacyShield } from "@/components/PartnerBranchPrivacyShield";
import { useTraining } from "./hooks/useTraining";
import { useCatalog } from "./hooks/useCatalog";
import { CatalogHeader } from "./components/catalog/CatalogHeader";
import { CatalogView } from "./components/catalog/CatalogView";
import { catalogStyles } from "./components/catalog/styles";
import { TrainingExportMenu } from "./components/TrainingExportMenu";
import { TrainingLegacyViews } from "./components/TrainingLegacyViews";
import { TrainingModals } from "./components/TrainingModals";

/** Exports fall back to everything when the view filters match nothing. */
const orAll = <T,>(filtered: T[], all: T[]) => (filtered.length > 0 ? filtered : all);

export default function TrainingPage() {
  const $ui = useUiText();
  const { targetBranch } = useBranchScope();
  const training = useTraining();
  const { isPartnerBranchBlocked, userBranchName, userBranchId, branches, activeTab, setActiveTab, openNewCourse } = training;
  const catalog = useCatalog({
    branchId: targetBranch || null,
    enabled: !isPartnerBranchBlocked,
    revision: [training.courses, training.enrollments],
  });

  if (isPartnerBranchBlocked) {
    return (
      <div className="min-h-screen p-3 sm:p-4 lg:p-5">
        <CatalogHeader activeTab={activeTab} onTabChange={setActiveTab} />
        <PartnerBranchPrivacyShield
          moduleName="Training & Certifications"
          userBranchName={userBranchName}
          hasNoBranch={!userBranchId}
        />
      </div>
    );
  }

  const isCatalog = activeTab === "courses";
  // The server decides; the legacy modals additionally apply their own role check.
  const canManage = training.canManage && !!catalog.data?.canManage;
  const noCourses = catalog.data?.courses.length === 0;
  const visibleIds = new Set(catalog.visible.map((course) => course.id));

  return (
    <div className="min-h-screen space-y-4 bg-white p-3 dark:bg-slate-950 sm:p-4 lg:p-5">
      <CatalogHeader
        stats={catalog.data?.stats}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        actions={(
          <>
            {!noCourses && (
              <TrainingExportMenu
                activeTab={activeTab}
                courses={isCatalog
                  ? training.courses.filter((course) => visibleIds.has(course.id))
                  : orAll(training.filteredCourses, training.courses)}
                enrollments={orAll(training.filteredEnrollments, training.enrollments)}
                certificates={training.certificates}
                disabled={training.loading || (isCatalog && !catalog.data)}
              />
            )}
            {canManage && !noCourses && (
              <button type="button" onClick={() => training.openEnroll()} className={catalogStyles.secondaryButton}>
                <i className="ri-user-add-line" aria-hidden="true" />{$ui("Enroll staff")}
              </button>
            )}
            {canManage && (
              <button type="button" onClick={() => openNewCourse()} className={catalogStyles.primaryButton}>
                <i className="ri-add-line" aria-hidden="true" />{$ui("New course")}
              </button>
            )}
          </>
        )}
      />
      {isCatalog ? (
        <CatalogView
          catalog={catalog}
          canManage={canManage}
          onNewCourse={() => openNewCourse()}
          onOpenSchedule={() => setActiveTab("calendar")}
        />
      ) : (
        <TrainingLegacyViews training={training} />
      )}
      <TrainingModals training={training} />
    </div>
  );
}
