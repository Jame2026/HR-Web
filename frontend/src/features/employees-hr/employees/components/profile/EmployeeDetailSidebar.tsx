import { useStorageImage } from "@/hooks/useStorageImage";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useEffect, useRef, useState } from "react";
import type { Employee } from "../../types";
import { DefaultAvatarSvg } from "@/components/DefaultAvatarSvg";
import { MediaLightboxModal } from "@/features/self-service/components/outside-work/MediaLightboxModal";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { formatDepartmentName, formatDivisionName } from "../../orgUnitUtils";

function resolveHonorific(title?: string | null, gender?: string | null): string {
  if (title && ["Mr", "Ms", "Mrs", "Miss"].includes(title)) {
    return title;
  }
  return gender?.toLowerCase() === "female" ? "Ms" : "Mr";
}

interface EmployeeDetailSidebarProps {
  employee: Employee;
  canEdit?: boolean;
  uploadingAvatar?: boolean;
  onUploadAvatar?: (file: File) => Promise<boolean | void>;
}

export const EmployeeDetailSidebar = memo(function EmployeeDetailSidebar({
  employee,
  canEdit = false,
  uploadingAvatar = false,
  onUploadAvatar,
}: Readonly<EmployeeDetailSidebarProps>) {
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

  const honorific = resolveHonorific(employee.title, employee.gender);

  const positionText =
    employee.position ||
    employee.role ||
    employee.employee_level ||
    "Admin / Accountant";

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

  return (
    <div className="w-full lg:w-72 xl:w-80 shrink-0">
      <div className="bg-white border border-border rounded-md p-6 text-center flex flex-col items-center">
        {/* Profile Avatar */}
        <div className="relative group mb-3.5">
          {hasRenderableAvatar ? (
            <button
              type="button"
              onClick={() => setShowPhotoPreview(true)}
              aria-label={$ui("View employee photo")}
              className="w-36 h-36 sm:w-40 sm:h-40 rounded-full bg-muted border border-border overflow-hidden flex items-center justify-center cursor-zoom-in p-0"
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
              className="w-36 h-36 sm:w-40 sm:h-40 rounded-full bg-muted border border-border overflow-hidden flex items-center justify-center"
            >
              <DefaultAvatarSvg />
            </div>
          )}

          {canEdit && onUploadAvatar && (
            <>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingAvatar}
                className="absolute bottom-1.5 left-1/2 -translate-x-1/2 rounded-full bg-slate-900/80 px-3 py-1 text-white text-[11px] font-medium shadow-sm opacity-95 sm:opacity-0 sm:pointer-events-none sm:group-hover:opacity-100 sm:group-hover:pointer-events-auto focus:opacity-100 focus:pointer-events-auto flex items-center justify-center transition-opacity cursor-pointer whitespace-nowrap"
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

        <MediaLightboxModal
          lightbox={photoLightbox}
          onClose={() => setShowPhotoPreview(false)}
        />
        {/* Employee Full Name + Honorific Tag */}
        <div className="flex items-center justify-center gap-1.5 flex-wrap">
          <h2 className="text-[15px] font-semibold text-foreground tracking-tight">
            {fullName}
          </h2>
          <span className="px-1.5 py-0.5 rounded bg-muted text-muted-foreground text-[11px] font-medium border border-border">
            {honorific}
          </span>
        </div>

        {/* Position / Role Subtitle */}
        <p className="text-[13px] text-muted-foreground font-normal mt-0.5">
          {$ui(positionText)}
        </p>

        {/* Subtle, compact Info Pills */}
        <div className="flex items-center justify-center gap-1.5 mt-3.5 flex-wrap">
          {buName && (
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-muted text-foreground text-[11px] font-medium border border-border"
              title={$ui("Business Unit")}
            >
              <i className="ri-building-line text-muted-foreground text-[11px]" />
              <span className="truncate max-w-[180px]">{buName}</span>
            </span>
          )}

          {divisionName && (
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-muted text-foreground text-[11px] font-medium border border-border"
              title={divisionName}
            >
              <i className="ri-node-tree text-muted-foreground text-[11px]" />
              <span className="truncate max-w-[240px]">{divisionName}</span>
            </span>
          )}

          {departmentName && (
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-muted text-foreground text-[11px] font-medium border border-border"
              title={departmentName}
            >
              <i className="ri-team-line text-muted-foreground text-[11px]" />
              <span className="truncate max-w-[240px]">{departmentName}</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
});

