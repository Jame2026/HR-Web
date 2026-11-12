import { memo, useState } from "react";
import type { Branch } from "../types";
import { BranchCompanyProfileSection } from "./BranchCompanyProfileSection";
import { BranchStaffSection } from "./BranchStaffSection";
import type { BranchDetailDrawerProps, DrawerTabType } from "./drawer/types";
import { BranchDrawerHero } from "./drawer/BranchDrawerHero";
import { BranchDrawerTabs } from "./drawer/BranchDrawerTabs";
import { BranchOperationsTab } from "./drawer/BranchOperationsTab";

export type { BranchDetailDrawerProps } from "./drawer/types";

export const BranchDetailDrawer = memo(function BranchDetailDrawer(props: BranchDetailDrawerProps) {
  if (!props.branch) return null;
  return <BranchDetailDrawerInner {...props} branch={props.branch} />;
});

function BranchDetailDrawerInner({
  branch,
  employees,
  deptGroups,
  empLoading,
  canManage,
  isAdmin,
  isSuperAdmin = false,
  userBranchId = null,
  onClose,
  onOpenEditModal,
  onDeleteBranch,
  onToggleStatus,
}: BranchDetailDrawerProps & { branch: Branch }) {
  const [activeTab, setActiveTab] = useState<DrawerTabType>("profile");
  const canManageThisBranch = isSuperAdmin || isAdmin || (canManage && (!userBranchId || branch.id === userBranchId));

  return (
    <div className="fixed right-0 top-0 h-full w-full sm:w-[480px] lg:w-[520px] bg-white border-l border-gray-100 overflow-y-auto z-40 flex flex-col shadow-2xl">
      {/* Panel Hero Header */}
      <BranchDrawerHero
        branch={branch}
        deptGroups={deptGroups}
        canManageThisBranch={canManageThisBranch}
        isAdmin={isAdmin}
        onOpenEditModal={onOpenEditModal}
        onDeleteBranch={onDeleteBranch}
        onClose={onClose}
      />

      {/* Drawer Section Tabs */}
      <BranchDrawerTabs
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        employeeCount={employees.length}
      />

      {/* TAB CONTENT 1: COMPANY PROFILE */}
      {activeTab === "profile" && (
        <BranchCompanyProfileSection
          branch={branch}
          canManage={canManageThisBranch}
          onOpenEditModal={onOpenEditModal}
        />
      )}

      {/* TAB CONTENT 2: OPERATIONS & SITES */}
      {activeTab === "operations" && (
        <BranchOperationsTab
          branch={branch}
          canManageThisBranch={canManageThisBranch}
          onOpenEditModal={onOpenEditModal}
          onToggleStatus={onToggleStatus}
        />
      )}

      {/* TAB CONTENT 3: STAFF BREAKDOWN */}
      {activeTab === "staff" && (
        <BranchStaffSection
          deptGroups={deptGroups}
          empLoading={empLoading}
          branchName={branch.name}
        />
      )}
    </div>
  );
}
