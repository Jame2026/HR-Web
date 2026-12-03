import { useBranchScope } from "@/context/BranchContext";
import { PartnerBranchPrivacyShield } from "@/components/PartnerBranchPrivacyShield";

export default function Analytics() {
  const { isPartnerBranchBlocked, userBranchName, userBranchId } = useBranchScope();

  if (isPartnerBranchBlocked) {
    return (
      <div className="p-6 lg:p-10 min-h-screen bg-white">
        <PartnerBranchPrivacyShield
          moduleName="Analytics Dashboard"
          userBranchName={userBranchName}
          hasNoBranch={!userBranchId}
        />
      </div>
    );
  }

  return <div className="p-6 lg:p-10 min-h-screen bg-white" />;
}
