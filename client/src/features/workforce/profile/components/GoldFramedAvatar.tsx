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
  avatarUrl,
  initials = "?",
  size = "lg",
  className = "",
}: GoldFramedAvatarProps) {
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
      <div className="w-full h-full rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800 flex items-center justify-center border-2 border-slate-200 dark:border-slate-700 shadow-md">
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt="Profile Avatar"
            className="w-full h-full object-cover object-center"
          />
        ) : (
          <DefaultAvatarSvg />
        )}
      </div>
    </div>
  );
});
