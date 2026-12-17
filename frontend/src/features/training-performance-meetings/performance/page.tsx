import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { PerformanceHeader } from "./components/PerformanceHeader";
import { PerformanceStatsRow } from "./components/PerformanceStatsRow";
import { PerformanceReviewsTab } from "./components/tabs/PerformanceReviewsTab";
import { PerformanceGoalsTab } from "./components/tabs/PerformanceGoalsTab";
import { SubmitReviewTab } from "./components/tabs/SubmitReviewTab";
import { AddGoalModal } from "./components/modals/AddGoalModal";
import { PartnerBranchPrivacyShield } from "@/components/PartnerBranchPrivacyShield";
import { usePerformance } from "./hooks/usePerformance";
import PageLoadingSkeleton from "@/components/PageLoadingSkeleton";

export default function PerformanceReviews() {
  const $ui = useAppUiText();
  const {
    isPartnerBranchBlocked, userBranchName, userBranchId, canManage,
    reviews, goals, employees, evaluators, currentEmployee, loading,
    activeTab, setActiveTab, selectedReview, setSelectedReview,
    filterQ, setFilterQ, filterStatus, setFilterStatus, filterDept, setFilterDept,
    departments, avgScore, submitted, drafts, filteredReviews,
    showGoalModal, setShowGoalModal, goalForm, setGoalForm,
    reviewForm, setReviewForm, submitting,
    handleSubmitReview, handleSelfAssessmentSubmit, handleStartAppraisal,
    handleAddGoal, updateGoalProgress,
  } = usePerformance();

  if (loading) {
    return <PageLoadingSkeleton />;
  }

  if (isPartnerBranchBlocked) {
    return (
      <div className="min-h-screen bg-[#FAFAFA] p-3 sm:p-4 lg:p-5">
        <PerformanceHeader canManage={false} onOpenAddGoal={() => {}} onOpenSubmitReview={() => {}} />
        <PartnerBranchPrivacyShield moduleName="Performance & Appraisals" userBranchName={userBranchName} hasNoBranch={!userBranchId} />
      </div>
    );
  }

  const tabOptions = canManage
    ? (["reviews", "goals", "submit", "self"] as const)
    : (["reviews", "goals", "self"] as const);

  return (
    <div className="min-h-screen bg-[#FAFAFA]">
      <div className="p-3 sm:p-4 lg:p-5">
        <PerformanceHeader
          canManage={canManage} onOpenAddGoal={() => setShowGoalModal(true)}
          onOpenSubmitReview={() => setActiveTab("submit")} activeTab={activeTab}
          reviews={filteredReviews.length > 0 ? filteredReviews : reviews} goals={goals} employees={employees}
        />

        <PerformanceStatsRow totalReviews={reviews.length} submitted={submitted} drafts={drafts} avgScore={avgScore} />

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-1 bg-muted rounded-xl p-1 mb-6 w-fit">
          {tabOptions.map((t) => (
            <button key={t} onClick={() => setActiveTab(t)}
              className={`px-5 py-2 rounded-lg text-[13px] font-semibold transition-all cursor-pointer ${
                activeTab === t ? "bg-white text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
              }`}>
              {t === "submit" ? $ui("Manager Evaluation") : t === "self" ? $ui("Self-Assessment") : t === "goals" ? $ui("Goals Tracker") : canManage ? $ui("All Reviews") : $ui("My Reviews")}
            </button>
          ))}
        </div>

        {activeTab === "reviews" && (
          <PerformanceReviewsTab
            reviews={filteredReviews} selectedReview={selectedReview} onSelectReview={setSelectedReview}
            filterQ={filterQ} setFilterQ={setFilterQ} filterStatus={filterStatus} setFilterStatus={setFilterStatus}
            filterDept={filterDept} setFilterDept={setFilterDept} departments={departments}
            canManage={canManage} onStartAppraisal={handleStartAppraisal}
          />
        )}

        {activeTab === "goals" && (
          <PerformanceGoalsTab goals={goals} employees={employees} onUpdateProgress={updateGoalProgress} />
        )}

        {activeTab === "submit" && canManage && (
          <SubmitReviewTab
            mode="manager" form={reviewForm} setForm={setReviewForm} employees={employees} evaluators={evaluators}
            currentEmployee={currentEmployee} goals={goals} submitting={submitting} onSubmit={handleSubmitReview}
          />
        )}

        {activeTab === "self" && (
          <SubmitReviewTab
            mode="self" form={reviewForm} setForm={setReviewForm} employees={employees} evaluators={evaluators}
            currentEmployee={currentEmployee} goals={goals} submitting={submitting} onSubmit={handleSelfAssessmentSubmit}
          />
        )}
      </div>

      <AddGoalModal
        isOpen={showGoalModal} onClose={() => setShowGoalModal(false)}
        form={goalForm} setForm={setGoalForm} employees={employees} submitting={submitting} onSubmit={handleAddGoal}
      />
    </div>
  );
}
