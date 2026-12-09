import { memo, useState } from "react";
import { getLeaveEmployeeInitials } from "../../utils/leaveDisplayUtils";

interface AvatarEmployee {
  avatar_url?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  display_name?: string | null;
  full_name?: string | null;
}

interface EmployeeAvatarProps {
  employee?: AvatarEmployee | null;
  /** Diameter in px; 34 in the table, 36 on mobile cards. */
  size?: number;
}

/**
 * A broken avatar URL used to render the browser's "?" glyph. Keep the initials
 * as the visible fallback and remember which URL failed so a cached good URL
 * still shows after the reason list refreshes.
 */
export const EmployeeAvatar = memo(function EmployeeAvatar({ employee, size = 34 }: EmployeeAvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const url = employee?.avatar_url?.trim() || "";
  const showImage = Boolean(url) && failedUrl !== url;
  const initials = getLeaveEmployeeInitials(employee);

  if (showImage) {
    return (
      <img
        src={url}
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        loading="lazy"
        onError={() => setFailedUrl(url)}
        className="shrink-0 rounded-full border border-border object-cover"
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-full bg-slate-100 font-semibold text-slate-600 ring-1 ring-inset ring-border"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.34) }}
    >
      {initials}
    </span>
  );
});
