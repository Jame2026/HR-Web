import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { ReactNode } from "react";
import { getJobStatusBadge } from "@/features/employees-hr/employees/constants";
import type { useProfile } from "../hooks/useProfile";
import { GoldFramedAvatar } from "./GoldFramedAvatar";
import { profileCardClass } from "./ProfileCard";

const actionClass = "inline-flex h-10 items-center justify-center gap-2 rounded-lg border px-4 text-sm font-medium disabled:opacity-50";

function PhotoActions({ profile }: Readonly<{ profile: ReturnType<typeof useProfile> }>) {
  const $ui = useAppUiText();
  const busy = profile.savingCrop || profile.removingAvatar;
  const outline = `${actionClass} border-blue-200 text-blue-600 hover:bg-blue-50 dark:border-blue-900 dark:text-blue-400 dark:hover:bg-blue-950/40`;

  // A photo must be removed before a new one can be uploaded.
  if (profile.avatarUrl) {
    return (
      <button type="button" disabled={busy} onClick={profile.handleRemoveAvatar} className={outline}>
        <i className="ri-delete-bin-line" aria-hidden="true" />{$ui(profile.removingAvatar ? "Removing photo..." : "Remove photo")}
      </button>
    );
  }
  return (
    <button type="button" disabled={busy} onClick={() => profile.fileInputRef.current?.click()} className={outline}>
      <i className="ri-camera-line" aria-hidden="true" />{$ui(profile.savingCrop ? "Uploading photo..." : "Upload photo")}
    </button>
  );
}

export function ProfileHero({ profile, onEdit, children }: Readonly<{ profile: ReturnType<typeof useProfile>; onEdit: () => void; children: ReactNode }>) {
  const $ui = useAppUiText();
  const { employee } = profile;
  const job = [employee?.position || employee?.role, employee?.department].filter(Boolean).join(" · ");
  const site = employee?.work_locations?.name || employee?.site || employee?.branches?.name;

  return (
    <section className={`${profileCardClass} overflow-hidden`}>
      <div className="h-24 bg-[#EEF2FF] dark:bg-indigo-950/40 sm:h-32" />
      <div className="flex flex-wrap items-start gap-x-5 gap-y-3 px-4 pb-5 sm:px-6">
        <div className="-mt-14 shrink-0 rounded-full border-4 border-card">
          <GoldFramedAvatar avatarUrl={profile.avatarUrl} initials={profile.initials} size="lg" />
        </div>
        <div className="min-w-0 flex-1 basis-56 pt-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl font-bold text-foreground [overflow-wrap:anywhere]">{profile.displayName || profile.user?.email || "—"}</h2>
            {employee?.status && (
              <span className={`rounded-lg px-2.5 py-0.5 text-xs font-semibold text-white ${getJobStatusBadge(employee.status).jobColor}`}>
                {getJobStatusBadge(employee.status).jobStatus}
              </span>
            )}
          </div>
          {job && <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground"><i className="ri-briefcase-line" aria-hidden="true" />{job}</p>}
          {site && <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground"><i className="ri-map-pin-line" aria-hidden="true" />{site}</p>}
        </div>
        <div className="flex flex-wrap gap-2.5 pt-3 sm:ml-auto sm:pt-4">
          <button type="button" onClick={onEdit} className={`${actionClass} border-blue-600 bg-blue-600 text-white hover:bg-blue-700`}>
            <i className="ri-edit-line" aria-hidden="true" />{$ui("Edit Profile")}
          </button>
          <PhotoActions profile={profile} />
        </div>
        <input ref={profile.fileInputRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={profile.handleAvatarSelect} />
      </div>
      {children}
    </section>
  );
}
