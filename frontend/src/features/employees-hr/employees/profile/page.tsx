import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useProfile } from "./hooks/useProfile";
import { profileCardClass } from "./components/ProfileCard";
import { ProfileHero } from "./components/ProfileHero";
import { ProfileStatusPanel } from "./components/ProfileStatusPanel";
import { ProfileEmployeeInfoCard } from "./components/ProfileEmployeeInfoCard";
import { ProfileAccountForm } from "./components/ProfileAccountForm";
import { ProfileLoginAttemptsTab } from "./components/ProfileLoginAttemptsTab";
import { ProfileSecurityTab } from "./components/ProfileSecurityTab";
import { SelfServicePayslipTab } from "@/features/payroll-finance";
import AvatarCropModal from "@/components/AvatarCropModal";

type ProfileTab = "overview" | "account" | "login_attempts" | "security" | "payroll";

function TabContent({ tab, profile, onEdit }: Readonly<{ tab: ProfileTab; profile: ReturnType<typeof useProfile>; onEdit: () => void }>) {
  const $ui = useAppUiText();
  if (tab === "overview") {
    return <ProfileEmployeeInfoCard employee={profile.employee} email={profile.user?.email} phone={profile.phone}
      employeeLoading={profile.employeeLoading} onEdit={onEdit} />;
  }
  return (
    <div className={`${profileCardClass} min-w-0 p-4 sm:p-6`}>
      {tab === "account" && (
        <ProfileAccountForm
          displayName={profile.displayName}
          setDisplayName={profile.setDisplayName}
          savingName={profile.savingName}
          onSaveName={profile.handleSaveName}
          email={profile.user?.email}
          employee={profile.employee}
          phone={profile.phone}
          setPhone={profile.setPhone}
          savingPhone={profile.savingPhone}
          onSavePhone={profile.handleSavePhone}
          newPassword={profile.newPassword}
          setNewPassword={profile.setNewPassword}
          confirmPassword={profile.confirmPassword}
          setConfirmPassword={profile.setConfirmPassword}
          savingPassword={profile.savingPassword}
          onChangePassword={profile.handleChangePassword}
          userRole={profile.role?.name || (profile.isSuperAdmin ? "Super Admin" : "Employee")}
          isSuperAdmin={profile.isSuperAdmin}
        />
      )}
      {tab === "login_attempts" && (
        <ProfileLoginAttemptsTab userCreatedAt={profile.user?.created_at} userLastSignInAt={profile.user?.last_sign_in_at} email={profile.user?.email} />
      )}
      {tab === "security" && <ProfileSecurityTab email={profile.user?.email} isSuperAdmin={profile.isSuperAdmin} />}
      {tab === "payroll" && (profile.employee?.id
        ? <SelfServicePayslipTab employeeId={profile.employee.id} employeeName={profile.displayName || profile.user?.email || "Employee"} />
        : <p className="p-8 text-center text-sm text-muted-foreground">{$ui(profile.employeeLoading ? "Loading employee profile..." : "No employee record is linked to this account.")}</p>)}
    </div>
  );
}

export default function Profile() {
  const $ui = useAppUiText();
  const [activeTab, setActiveTab] = useState<ProfileTab>("overview");
  const profile = useProfile();
  const editAccount = () => setActiveTab("account");

  useEffect(() => {
    if (!profile.roleLoading && !profile.isSuperAdmin && activeTab === "security") {
      setActiveTab("overview");
    }
  }, [profile.roleLoading, profile.isSuperAdmin, activeTab]);

  const tabs: { id: ProfileTab; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "account", label: "Account Settings" },
    { id: "login_attempts", label: "Login Attempts" },
    ...(profile.isSuperAdmin ? [{ id: "security" as const, label: "Security" }] : []),
    { id: "payroll", label: "Payroll" },
  ];

  return (
    <div className="min-h-[calc(100vh-72px)] space-y-5 overflow-x-hidden bg-[#F7F8FA] p-3 text-foreground dark:bg-background sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{$ui("My Profile")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{$ui("Manage your personal account details")}</p>
        </div>
        {profile.can("employees") && (
          <Link to="/employees" className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#00324d] px-4 text-sm font-medium text-white hover:bg-[#00486e]">
            <i className="ri-arrow-left-line" aria-hidden="true" />{$ui("Back to List")}
          </Link>
        )}
      </header>

      <ProfileHero profile={profile} onEdit={editAccount}>
        <nav className="flex gap-2 overflow-x-auto border-t border-border px-4 py-3.5 sm:px-6" aria-label={$ui("Profile categories")}>
          {tabs.map(tab => (
            <button key={tab.id} type="button" aria-current={activeTab === tab.id ? "page" : undefined} onClick={() => setActiveTab(tab.id)}
              className={`h-9 shrink-0 whitespace-nowrap rounded-lg px-3.5 text-sm font-medium transition-colors ${activeTab === tab.id
                ? "bg-blue-600 text-white" : "bg-muted text-foreground hover:bg-blue-100 hover:text-blue-700 dark:hover:bg-blue-950"}`}>
              {$ui(tab.label)}
            </button>
          ))}
        </nav>
      </ProfileHero>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-5">
          <TabContent tab={activeTab} profile={profile} onEdit={editAccount} />
        </div>
        <ProfileStatusPanel profile={profile} />
      </div>

      {profile.avatarSrc && (
        <AvatarCropModal imageSrc={profile.avatarSrc} onConfirm={profile.handleCropConfirm} onCancel={profile.closeCropModal} saving={profile.savingCrop} />
      )}
    </div>
  );
}
