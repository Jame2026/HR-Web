import { AdminDashboard } from "./AdminDashboard";
import { MobileFabQuickActions } from "./components/MobileFabQuickActions";
import { PartnerBranchPrivacyShield } from "@/components/PartnerBranchPrivacyShield";
import { useCompanyDashboard } from "./hooks/useCompanyDashboard";

export default function CompanyDashboard() {
  const {
    can,
    isPartnerBranchBlocked,
    userBranchName,
    userBranchId,
    fabOpen,
    setFabOpen,
    fabRef,
  } = useCompanyDashboard();

  if (isPartnerBranchBlocked) {
    return (
      <div className="p-3 sm:p-4 lg:p-5 max-w-[1600px] mx-auto min-h-[70vh] flex flex-col items-center justify-center">
        <PartnerBranchPrivacyShield
          moduleName="Company Dashboard"
          userBranchName={userBranchName}
          hasNoBranch={!userBranchId}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <AdminDashboard />
      <MobileFabQuickActions
        fabOpen={fabOpen}
        setFabOpen={setFabOpen}
        fabRef={fabRef}
        can={can}
      />
    </div>
  );
}
