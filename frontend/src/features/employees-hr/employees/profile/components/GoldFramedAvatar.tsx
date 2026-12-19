import { AvatarImageWithFallback } from "@/shared/components/AvatarImageWithFallback";
import { useStorageImage } from "@/hooks/useStorageImage";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { DefaultAvatarSvg } from "@/components/DefaultAvatarSvg";

interface GoldFramedAvatarProps {
  avatarUrl?: string | null;
  initials?: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
  isSuperAdmin?: boolean;
}

export const GoldFramedAvatar = memo(function GoldFramedAvatar({
  avatarUrl: storedAvatarUrl,
  initials = "?",
  size = "lg",
  className = "",
}: GoldFramedAvatarProps) {
  const $ui = useAppUiText();
  const avatarUrl = useStorageImage(storedAvatarUrl);
  const standardSizeClass = {
    sm: "w-16 h-16",
    md: "w-24 h-24",
    lg: "w-28 h-28",
    xl: "w-36 h-36",
  }[size] || "w-28 h-28";

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none shrink-0 ${standardSizeClass} ${className}`}
    >
      <div className="w-full h-full rounded-full overflow-hidden bg-muted flex items-center justify-center border-2 border-border shadow-md">
        <AvatarImageWithFallback src={avatarUrl} alt={$ui("Profile Avatar")} className="w-full h-full object-cover object-center">
          <DefaultAvatarSvg />
        </AvatarImageWithFallback>
      </div>
    </div>
  );
});
