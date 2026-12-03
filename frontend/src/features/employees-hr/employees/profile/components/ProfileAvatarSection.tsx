import { useStorageImage } from "@/hooks/useStorageImage";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { isPhoneSyntheticEmail, syntheticEmailToPhone, formatDisplayPhone } from "@/lib/phoneUtils";

interface ProfileAvatarSectionProps {
  avatarUrl?: string;
  displayName: string;
  email?: string;
  initials: string;
  savingCrop: boolean;
  removingAvatar: boolean;
  editMenuOpen: boolean;
  setEditMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onAvatarSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onEditAvatar: () => void;
  onRemoveAvatar: () => void;
  roleName?: string;
  department?: string;
}

export const ProfileAvatarSection = memo(function ProfileAvatarSection({
  avatarUrl: storedAvatarUrl,
  displayName,
  email,
  initials,
  savingCrop,
  removingAvatar,
  editMenuOpen,
  setEditMenuOpen,
  fileInputRef,
  onAvatarSelect,
  onEditAvatar,
  onRemoveAvatar,
  roleName,
  department,
}: ProfileAvatarSectionProps) {
  const $ui = useAppUiText();
  const avatarUrl = useStorageImage(storedAvatarUrl);
  const isPhone = isPhoneSyntheticEmail(email);
  const displayContact = isPhone ? formatDisplayPhone(syntheticEmailToPhone(email)) : email;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 pb-1">
      <div className="flex items-center gap-5 min-w-0">
        {/* Avatar with Floating Camera Button */}
        <div className="relative shrink-0">
          <div className="w-20 h-20 rounded-full overflow-hidden ring-4 ring-slate-100/90 shadow-xs bg-muted flex items-center justify-center">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-primary/10 flex items-center justify-center text-primary text-2xl font-bold">
                {initials}
              </div>
            )}
          </div>

          {/* Floating Camera Button on Avatar */}
          <button
            type="button"
            onClick={() => setEditMenuOpen((v) => !v)}
            disabled={savingCrop || removingAvatar}
            title={$ui("Change photo")}
            aria-label={$ui("Change photo")}
            className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-white border border-border shadow-sm flex items-center justify-center text-foreground hover:text-primary hover:bg-accent transition-all cursor-pointer disabled:opacity-40"
          >
            <i className="ri-camera-fill text-[13px]" />
          </button>
        </div>

        {/* User Details */}
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl font-bold text-foreground tracking-tight truncate">
              {displayName || displayContact}
            </h2>
            {roleName && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-primary border border-blue-200/60">
                {roleName}
              </span>
            )}
            {department && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-muted text-foreground border border-border">
                {department}
              </span>
            )}
          </div>

          <p className="text-[13px] text-muted-foreground flex items-center gap-1.5 font-normal">
            {isPhone ? (
              <i className="ri-phone-line text-muted-foreground text-xs" />
            ) : (
              <i className="ri-mail-line text-muted-foreground text-xs" />
            )}
            <span className="truncate">{displayContact}</span>
          </p>

          {savingCrop && (
            <p className="text-[11px] text-primary font-medium flex items-center gap-1 pt-0.5">
              <i className="ri-loader-4-line animate-spin" />{$ui("Uploading photo...")}</p>
          )}
          {removingAvatar && (
            <p className="text-[11px] text-primary font-medium flex items-center gap-1 pt-0.5">
              <i className="ri-loader-4-line animate-spin" />{$ui("Removing photo...")}</p>
          )}
        </div>
      </div>

      {/* Edit Photo Action Menu Button */}
      <div className="relative self-start sm:self-center shrink-0 flex items-center gap-2">
        {storedAvatarUrl && (
          <button
            type="button"
            onClick={onRemoveAvatar}
            disabled={savingCrop || removingAvatar}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 rounded-xl text-xs font-semibold shadow-2xs transition-all cursor-pointer disabled:opacity-40"
          >
            <i className="ri-delete-bin-line text-[14px]" />
            <span>{$ui("Remove photo")}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setEditMenuOpen((v) => !v)}
          disabled={savingCrop || removingAvatar}
          className="inline-flex items-center gap-2 px-3.5 py-2 bg-muted hover:bg-accent text-foreground border border-border rounded-xl text-xs font-semibold shadow-2xs hover:border-input transition-all cursor-pointer disabled:opacity-40"
        >
          <i className="ri-image-edit-line text-[14px] text-muted-foreground" />
          <span>{$ui("Edit photo")}</span>
          <i
            className={`ri-arrow-down-s-line text-xs text-muted-foreground transition-transform ${
              editMenuOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        {editMenuOpen && (
          <>
            <div
              className="fixed inset-0 z-30"
              onClick={() => setEditMenuOpen(false)}
            />
            <div className="absolute right-0 top-full mt-1.5 w-48 bg-white border border-border rounded-2xl shadow-xl z-40 py-1.5 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
              <button
                onClick={() => {
                  setEditMenuOpen(false);
                  fileInputRef.current?.click();
                }}
                disabled={Boolean(storedAvatarUrl)}
                title={storedAvatarUrl ? $ui("Remove photo first") : undefined}
                className="flex items-center gap-2.5 w-full px-4 py-2.5 text-[12px] font-medium text-foreground hover:bg-accent transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent"
              >
                <i className="ri-upload-2-line text-sm text-primary" />{$ui("Upload new photo")}</button>
              {storedAvatarUrl && (
                <div className="px-4 py-1.5 text-[10px] text-muted-foreground">
                  {$ui("Remove your current photo before uploading a new one.")}
                </div>
              )}
              {storedAvatarUrl && (
                <button
                  onClick={() => {
                    setEditMenuOpen(false);
                    onEditAvatar();
                  }}
                  className="flex items-center gap-2.5 w-full px-4 py-2.5 text-[12px] font-medium text-foreground hover:bg-accent transition-colors cursor-pointer"
                >
                  <i className="ri-crop-line text-sm text-muted-foreground" />{$ui("Re-crop current photo")}</button>
              )}
              {storedAvatarUrl && (
                <button
                  onClick={() => {
                    setEditMenuOpen(false);
                    onRemoveAvatar();
                  }}
                  className="flex items-center gap-2.5 w-full px-4 py-2.5 text-[12px] font-medium text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                >
                  <i className="ri-delete-bin-line text-sm" />{$ui("Remove photo")}</button>
              )}
            </div>
          </>
        )}
      </div>

      {/* Hidden input — opened via Upload new photo */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={onAvatarSelect}
      />
    </div>
  );
});
