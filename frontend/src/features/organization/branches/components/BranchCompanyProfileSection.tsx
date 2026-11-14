import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useEffect } from "react";
import type { Branch } from "../types";
import { ProfileViewRows } from "./profile/ProfileViewRows";
import { EditCompanyProfileForm } from "./profile/EditCompanyProfileForm";

interface BranchCompanyProfileSectionProps {
  branch: Branch;
  canManage: boolean;
  onOpenEditModal?: (branch: Branch) => void;
  allowedBranches?: Branch[];
  onSelectBranchId?: (id: string) => void;
  hideHeader?: boolean;
}

export const BranchCompanyProfileSection = memo(function BranchCompanyProfileSection({
  branch,
  canManage,
  allowedBranches = [],
  onSelectBranchId,
  hideHeader = false,
}: BranchCompanyProfileSectionProps) {
  const $ui = useAppUiText();
  const [currentBranch, setCurrentBranch] = useState<Branch>(branch);
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    setCurrentBranch(branch);
  }, [branch]);

  const handleSaveSuccess = (updated: Branch) => {
    setCurrentBranch(updated);
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <EditCompanyProfileForm
        branch={currentBranch}
        onSaveSuccess={handleSaveSuccess}
        onDiscard={() => setIsEditing(false)}
      />
    );
  }

  return (
    <div className="bg-white">
      {/* Top Header */}
      {!hideHeader && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between px-4 sm:px-8 py-3.5 border-b border-border bg-white gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-[15px] sm:text-[16px] font-normal text-foreground tracking-tight">{$ui("Company Profile")}</h2>

            {/* BU Switcher dropdown for Super Admins */}
            {allowedBranches.length > 1 && onSelectBranchId && (
              <select
                value={currentBranch.id}
                onChange={(e) => onSelectBranchId(e.target.value)}
                className="text-xs font-semibold px-2.5 py-1 rounded-md border border-border bg-muted text-foreground cursor-pointer focus:outline-none focus:border-[#0088cc] max-w-[180px] truncate"
              >
                {allowedBranches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {canManage && (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 bg-[#0088cc] hover:bg-[#0077b3] text-white text-[12.5px] font-medium rounded shadow-2xs transition-colors cursor-pointer w-full sm:w-auto"
            >
              <i className="ri-edit-box-line text-sm" />{$ui("Edit Company Profile")}</button>
          )}
        </div>
      )}

      {/* Structured Read View */}
      <ProfileViewRows
        branch={currentBranch}
        canManage={canManage}
        onOpenEdit={() => setIsEditing(true)}
      />
    </div>
  );
});
