import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

export const ProfileHeader = memo(function ProfileHeader() {
  const $ui = useAppUiText();
  return (
    <div className="mb-6">
      <h1 className="text-2xl md:text-3xl font-bold text-[#1A1A1A]">{$ui("My Profile")}</h1>
      <p className="text-[13px] text-muted-foreground mt-1">{$ui("Manage your personal account details")}</p>
    </div>
  );
});
