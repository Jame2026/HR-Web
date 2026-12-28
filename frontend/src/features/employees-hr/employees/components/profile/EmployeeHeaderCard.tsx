import { useStorageImage } from "@/hooks/useStorageImage";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useEffect, useRef, useState, type ReactNode } from "react";
import type { Employee } from "../../types";
import { MediaLightboxModal } from "@/features/self-service/components/outside-work/MediaLightboxModal";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { formatDepartmentName, formatDivisionName } from "../../orgUnitUtils";

interface EmployeeHeaderCardProps {
  employee: Employee;
  canEdit?: boolean;
  uploadingAvatar?: boolean;
  onUploadAvatar?: (file: File) => Promise<boolean | void>;
  /** Buttons shown on the right side of the card. */
  actions?: ReactNode;
  /** Tab bar attached to the bottom of the card. */
  children?: ReactNode;
}

export const EmployeeHeaderCard = memo(function EmployeeHeaderCard({
  employee,
  canEdit = false,
  uploadingAvatar = false,
  onUploadAvatar,
  actions,
  children,
}: Readonly<EmployeeHeaderCardProps>) {
  const $ui = useAppUiText();
  const avatarUrl = useStorageImage(employee.avatar_url);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showPhotoPreview, setShowPhotoPreview] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setShowPhotoPreview(false);
    setImageFailed(false);
  }, [employee.id, employee.avatar_url, avatarUrl]);
  const fullName = formatKhmerFullName(employee);
  const hasRenderableAvatar = Boolean(employee.avatar_url && avatarUrl && !imageFailed);

  const initials = [employee.first_name, employee.last_name]
    .map((part) => part?.trim().charAt(0) ?? "")
    .join("")
    .toUpperCase() || fullName.charAt(0).toUpperCase();

  const positionText = employee.position || employee.role || employee.employee_level;

  const buName =
    employee.bu_full_name ||
    employee.code_bu ||
    employee.branches?.name ||
    (employee as any).company ||
    "";

  const divisionName = formatDivisionName(employee.division);
  const departmentName = formatDepartmentName(employee.department);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void Promise.resolve(onUploadAvatar?.(file)).catch(() => undefined);
  };

  const photoLightbox =
    showPhotoPreview && hasRenderableAvatar && employee.avatar_url
      ? {
          url: employee.avatar_url,
          type: "image" as const,
          alt: $ui("{{value0}} photo preview", { value0: fullName }),
        }
      : null;

  const subtitle = [positionText && $ui(positionText), departmentName].filter(Boolean).join(", ");
  const unitLine = [buName, divisionName].filter(Boolean).join(" · ");
  const isActive = employee.status?.toLowerCase() === "active";
  const avatarClass = "w-20 h-20 rounded-full overflow-hidden flex items-center justify-center";

  return (
    <div className="rounded-xl border border-border bg-card">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-5">
        <div className="relative group shrink-0 self-start sm:self-auto">
          {hasRenderableAvatar ? (
            <button
              type="button"
              onClick={() => setShowPhotoPreview(true)}
              aria-label={$ui("View employee photo")}
              className={`${avatarClass} border border-border bg-muted cursor-zoom-in p-0`}
            >
              <img
                src={avatarUrl}
                alt={fullName}
                onError={() => setImageFailed(true)}
                className="w-full h-full object-cover"
              />
            </button>
          ) : (
            <div
              role="img"
              aria-label={fullName}
              className={`${avatarClass} bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-200 text-2xl font-semibold`}
            >
              {initials}
            </div>
          )}

          {canEdit && onUploadAvatar && (
            <>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingAvatar}
                className="absolute bottom-0 left-1/2 -translate-x-1/2 rounded-full bg-slate-900/80 px-2.5 py-0.5 text-white text-[11px] font-medium shadow-sm opacity-95 sm:opacity-0 sm:pointer-events-none sm:group-hover:opacity-100 sm:group-hover:pointer-events-auto focus:opacity-100 focus:pointer-events-auto transition-opacity cursor-pointer whitespace-nowrap"
                title={$ui("Change Photo")}
              >
                {uploadingAvatar ? "..." : $ui("Change")}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </>
          )}
        </div>

        <MediaLightboxModal lightbox={photoLightbox} onClose={() => setShowPhotoPreview(false)} />

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl font-semibold text-foreground tracking-tight">{fullName}</h1>
            {employee.status && (
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                  isActive
                    ? "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {$ui(employee.status)}
              </span>
            )}
          </div>
          {subtitle && <p className="text-[13px] text-muted-foreground mt-0.5">{subtitle}</p>}
          {unitLine && <p className="text-[13px] text-muted-foreground mt-0.5">{unitLine}</p>}
        </div>

        {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
      </div>
      {children}
    </div>
  );
});
