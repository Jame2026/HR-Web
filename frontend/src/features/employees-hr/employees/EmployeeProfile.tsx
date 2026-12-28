import { useAssetDetail } from "@/features/it-assets-tools/it/hooks/useAssetDetail";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useMemo } from "react";
import { useParams, useLocation, useNavigate, Link } from "react-router-dom";
import { EmployeeHeaderCard } from "./components/profile/EmployeeHeaderCard";
import { EmployeeProfileActions } from "./components/profile/EmployeeProfileActions";
import { usePermissions } from "@/features/auth";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import { EmployeeOverviewTabs, type OverviewTabKey } from "./components/overview/EmployeeOverviewTabs";
import { EmployeeProfileTab } from "./components/profile/EmployeeProfileTab";
import { JoiningInfoTab } from "./components/profile/JoiningInfoTab";
import { MovementInfoCard } from "./components/overview/MovementInfoCard";
import { ComplaintSuggestionCard } from "./components/overview/ComplaintSuggestionCard";
import { WarningInfoCard } from "./components/overview/WarningInfoCard";
import { PayrollHistoryCard } from "./components/profile/PayrollHistoryCard";
import { AssetInfoCard } from "./components/overview/AssetInfoCard";
import { QuickEditManagerModal } from "./components/profile/QuickEditManagerModal";
import { useEmployeeProfile } from "./hooks/useEmployeeProfile";
import { filterBuManagers } from "./hooks/employeeProfileLoader";
import { ProfileBankAndIdSection } from "./components/profile/detail/ProfileBankAndIdSection";
import { ProfileEmergencyAndFamilySection } from "./components/profile/detail/ProfileEmergencyAndFamilySection";
import { ProfileEducationTrainingAndWorkSection } from "./components/profile/detail/ProfileEducationTrainingAndWorkSection";
import { EmployeeMovementAttachmentSection } from "./components/overview/movements/EmployeeMovementAttachmentSection";

const SECTION_CARD = "rounded-xl border border-border bg-card p-5";

function scrollIntoViewOnMount(node: HTMLDivElement | null) {
  node?.scrollIntoView();
}

export default function EmployeeProfile() {
  const $ui = useAppUiText();
  const { id } = useParams<{ id: string }>();
  const { hash } = useLocation();
  const navigate = useNavigate();
  const assetDetail = useAssetDetail("employee-asset");
  const [selectedTab, setActiveTab] = useState<OverviewTabKey>(() => {
    if (assetDetail.id) return "assets";
    return hash === "#dependents" ? "emergency" : "personal";
  });
  const activeTab = assetDetail.id ? "assets" : selectedTab;
  const [showManagerModal, setShowManagerModal] = useState(false);
  const { can, isAdmin } = usePermissions();
  const { employee: myEmployee } = useMyEmployee();

  const handleSelectTab = (newTab: OverviewTabKey) => {
    if (newTab === activeTab) return;
    if (assetDetail.id) assetDetail.close();
    setActiveTab(newTab);
  };

  const {
    canEdit,
    canViewSalary,
    employee,
    loading,
    uploadingAvatar,
    manager,
    payrollRecords,
    form,
    userManagementUsers,
    loadEmployee,
    uploadAvatar,
  } = useEmployeeProfile(id);

  const dynamicBuManagers = useMemo(() => {
    const effectiveBranchId = form.branch_id || employee?.branch_id;
    const effectiveBuName = form.bu_full_name || employee?.bu_full_name || employee?.branches?.name;
    const effectiveCodeBu = form.code_bu || employee?.code_bu;

    return filterBuManagers(
      userManagementUsers,
      employee?.id,
      effectiveBranchId,
      effectiveBuName,
      effectiveCodeBu
    );
  }, [form.branch_id, form.bu_full_name, form.code_bu, employee, userManagementUsers]);

  const handleBack = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate("/employees");
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-10 h-10 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="p-10 text-center">
        <i className="ri-user-search-line text-4xl text-gray-300 mb-3 block" />
        <p className="text-muted-foreground">{$ui("Employee not found")}</p>
        <Link to="/employees" className="text-[13px] text-primary hover:underline mt-2 inline-block">{$ui("Back to Employment")}</Link>
      </div>
    );
  }

  const editProfile = canEdit
    ? () => navigate(`/employees?action=edit&employee=${encodeURIComponent(employee.id)}`)
    : undefined;
  // The leave API only returns other people's requests to administrators.
  const showLeaveBalance = isAdmin || myEmployee?.id === employee.id;

  return (
    <div className="p-3 sm:p-4 lg:p-5 min-h-screen bg-[#F7F9FA] dark:bg-background font-sans">
      <button
        type="button"
        onClick={handleBack}
        className="inline-flex items-center gap-1 mb-2 text-[13px] text-muted-foreground hover:text-foreground cursor-pointer"
      >
        <i className="ri-arrow-left-s-line" />
        {$ui("Back")}
      </button>

      <div className="space-y-4">
        <EmployeeHeaderCard
          employee={employee}
          canEdit={canEdit}
          uploadingAvatar={uploadingAvatar}
          onUploadAvatar={uploadAvatar}
          actions={
            <EmployeeProfileActions
              key={employee.id}
              employeeId={employee.id}
              onEdit={editProfile}
              canChangeStatus={canEdit && can("change-statuses")}
              onStatusSaved={() => id && loadEmployee(id)}
            />
          }
        >
          <EmployeeOverviewTabs
            activeTab={activeTab}
            onSelectTab={handleSelectTab}
            canViewSalary={canViewSalary}
          />
        </EmployeeHeaderCard>

        {activeTab === "personal" && (
          <EmployeeProfileTab
            key={employee.id}
            employee={employee}
            onEdit={editProfile}
            showLeaveBalance={showLeaveBalance}
          />
        )}
        {activeTab === "joining" && <JoiningInfoTab key={employee.id} employee={employee} manager={manager} />}
        {activeTab === "payroll" && canViewSalary && (
          <PayrollHistoryCard employee={employee} payrollRecords={payrollRecords} />
        )}
        {activeTab === "documents" && (
          <div className={SECTION_CARD}>
            <EmployeeMovementAttachmentSection employee={employee} categoryKey="personal" />
          </div>
        )}
        {(activeTab === "education" || activeTab === "experience") && (
          <div className={SECTION_CARD}>
            <ProfileEducationTrainingAndWorkSection key={employee.id} employee={employee} show={activeTab} />
          </div>
        )}
        {activeTab === "bank" && (
          <div className={SECTION_CARD}>
            <ProfileBankAndIdSection key={employee.id} employee={employee} />
          </div>
        )}
        {activeTab === "emergency" && (
          <div
            id="dependents"
            className={`${SECTION_CARD} scroll-mt-24`}
            ref={hash === "#dependents" ? scrollIntoViewOnMount : undefined}
          >
            <ProfileEmergencyAndFamilySection key={employee.id} employee={employee} />
          </div>
        )}
        {activeTab === "assets" && <AssetInfoCard employee={employee} />}
        {activeTab === "movement" && <MovementInfoCard employee={employee} />}
        {activeTab === "complaints" && <ComplaintSuggestionCard employee={employee} />}
        {activeTab === "warning" && <WarningInfoCard employee={employee} />}
      </div>

      {employee && (
        <QuickEditManagerModal
          isOpen={showManagerModal}
          onClose={() => setShowManagerModal(false)}
          employee={employee}
          manager={manager}
          allEmployees={dynamicBuManagers}
          onSuccess={() => id && loadEmployee(id)}
        />
      )}
    </div>
  );
}
