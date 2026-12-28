import { DevicePhoneMobileIcon, HandRaisedIcon, LightBulbIcon } from "@heroicons/react/24/outline";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState } from "react";
import {
  formatPhoneDisplay,
  toE164Phone,
  buildTelegramInviteMessage,
  createTelegramDirectChatUrl,
} from "@/lib/telegramInvite";

export interface TelegramInviteModalProps {
  isOpen: boolean;
  onClose: () => void;
  employeeName: string;
  phone: string;
  inviteLink: string;
  roleName?: string;
}

export function TelegramInviteModal({
  isOpen,
  onClose,
  employeeName,
  phone,
  inviteLink,
  roleName,
}: Readonly<TelegramInviteModalProps>) {
  const $ui = useAppUiText();
  const [copiedMessage, setCopiedMessage] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  if (!isOpen) return null;

  const fullMessage = buildTelegramInviteMessage({
    name: employeeName,
    phone,
    inviteLink,
  });

  const formattedPhone = formatPhoneDisplay(phone);
  const e164Phone = toE164Phone(phone);

  const handleOpenDirectChat = () => {
    navigator.clipboard.writeText(fullMessage).catch(() => {});
    setCopiedMessage(true);
    setTimeout(() => setCopiedMessage(false), 2500);
    const chatUrl = createTelegramDirectChatUrl(phone);
    window.open(chatUrl, "_blank", "noopener,noreferrer");
  };

  const handleCopyMessage = () => {
    navigator.clipboard.writeText(fullMessage);
    setCopiedMessage(true);
    setTimeout(() => setCopiedMessage(false), 2500);
  };

  const handleCopyLinkOnly = () => {
    navigator.clipboard.writeText(inviteLink);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-card rounded-2xl max-w-md w-full shadow-2xl border border-border overflow-hidden flex flex-col">
        {/* Compact Header with Recipient & Status */}
        <div className="px-5 py-3.5 border-b border-border flex items-center justify-between bg-gradient-to-r from-sky-500/10 via-primary/5 to-indigo-50/20 dark:from-sky-950/40 dark:via-slate-900 dark:to-indigo-950/20 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#229ED9] to-[#2AABEE] text-white flex items-center justify-center shadow-xs shrink-0">
              <i className="ri-telegram-fill text-xl" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="font-bold text-foreground text-sm truncate">
                  {employeeName}
                </h3>
                {roleName && (
                  <span className="text-[10px] font-semibold text-blue-800 dark:text-sky-300 bg-blue-50 dark:bg-sky-950/60 border border-blue-200 dark:border-sky-800/60 px-1.5 py-0.2 rounded">
                    {roleName}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground flex items-center gap-1.5 mt-0.5">
                <span className="font-mono font-medium text-foreground">{formattedPhone}</span>
                <span className="text-gray-300 dark:text-foreground">•</span>
                <span className="text-amber-700 dark:text-amber-400 font-medium">{$ui("Valid 24h")}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg text-muted-foreground hover:text-foreground dark:hover:text-slate-200 hover:bg-accent flex items-center justify-center transition-colors cursor-pointer shrink-0 ml-2"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        {/* Compact Content Body (No Vertical or Horizontal Scrolling Needed) */}
        <div className="p-5 space-y-3 min-w-0">
          {/* Message Preview Box */}
          <div className="space-y-1 min-w-0">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-foreground flex items-center gap-1">
                <i className="ri-chat-smile-2-line text-sky-600 dark:text-sky-400 text-xs" />
                <span>{$ui("Invitation Message")}</span>
              </span>
              <button
                type="button"
                onClick={handleCopyMessage}
                className="text-[11px] font-semibold text-primary dark:text-sky-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <i className={copiedMessage ? "ri-check-line text-xs text-emerald-600 dark:text-emerald-400" : "ri-file-copy-line text-xs"} />
                <span>{copiedMessage ? $ui("Copied!") : $ui("Copy Text")}</span>
              </button>
            </div>

            <div className="p-3 bg-sky-50/60 dark:bg-sky-950/30 border border-sky-200/70 dark:border-sky-900/50 rounded-xl text-xs text-foreground space-y-2 min-w-0">
              <p className="text-foreground leading-snug"><HandRaisedIcon className="size-4 shrink-0 inline-block align-text-bottom mr-1" aria-hidden="true" />{$ui("Hello")}{" "}<strong>{employeeName}</strong>{$ui(", you have been invited to join")}{" "}<strong>{$ui("Samaki")}</strong>!
              </p>

              {/* Password Setup Link Card */}
              <div className="p-2 bg-card border border-info/30 rounded-lg flex items-center justify-between gap-2 min-w-0 shadow-2xs">
                <div className="flex items-center gap-1.5 text-[11px] text-foreground font-mono truncate min-w-0">
                  <i className="ri-link text-sky-600 dark:text-sky-400 text-xs shrink-0" />
                  <span className="truncate">{inviteLink}</span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyLinkOnly}
                  className="text-[10px] font-bold text-sky-700 dark:text-sky-300 hover:text-sky-900 dark:hover:text-white bg-sky-50 dark:bg-sky-900/50 hover:bg-sky-100 dark:hover:bg-sky-900/80 px-2 py-0.5 rounded border border-sky-200 dark:border-sky-800 shrink-0 transition-colors cursor-pointer"
                >
                  {copiedLink ? $ui("Copied!") : $ui("Copy Link")}
                </button>
              </div>

              <div className="text-[10.5px] text-muted-foreground flex items-center justify-between pt-0.5 border-t border-sky-200/40 dark:border-sky-900/40">
                <span className="inline-flex items-center gap-1"><DevicePhoneMobileIcon className="size-4 shrink-0" aria-hidden="true" />{$ui("Login with phone:")}{" "}<strong>{formattedPhone}</strong></span>
                <span className="text-amber-700 dark:text-amber-400 font-medium">{$ui("Expires in 24 hours")}</span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2 pt-1 min-w-0">
            <button
              type="button"
              onClick={handleOpenDirectChat}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#229ED9] to-[#2AABEE] hover:from-[#1e8cc0] hover:to-[#229ed9] transition-all flex items-center justify-center gap-2 shadow-sm shadow-sky-500/20 cursor-pointer active:scale-[0.99]"
            >
              <i className="ri-telegram-fill text-base" />
              <span>{$ui("Open Telegram Chat")}{" "}{e164Phone ? $ui("({{value0}})", { value0: (e164Phone) }) : ""}</span>
            </button>

            <div className="grid grid-cols-2 gap-2 min-w-0">
              <button
                type="button"
                onClick={handleCopyMessage}
                className={`py-2 px-3 border rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer min-w-0 ${
                  copiedMessage
                    ? "border-emerald-500 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300"
                    : "border-border text-foreground hover:bg-accent"
                }`}
              >
                <i
                  className={
                    copiedMessage
                      ? "ri-check-double-line text-emerald-600 dark:text-emerald-400 text-sm shrink-0"
                      : "ri-file-copy-line text-sm shrink-0"
                  }
                />
                <span className="truncate">{copiedMessage ? $ui("Copied!") : $ui("Copy Message")}</span>
              </button>

              <button
                type="button"
                onClick={handleCopyLinkOnly}
                className={`py-2 px-3 border rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer min-w-0 ${
                  copiedLink
                    ? "border-emerald-500 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300"
                    : "border-border text-foreground hover:bg-accent"
                }`}
              >
                <i className={copiedLink ? "ri-check-line text-emerald-600 dark:text-emerald-400 text-sm shrink-0" : "ri-link text-sm shrink-0"} />
                <span className="truncate">{copiedLink ? $ui("Copied!") : $ui("Copy Link")}</span>
              </button>
            </div>

            <p className="text-[10.5px] text-muted-foreground text-center pt-0.5"><LightBulbIcon className="size-3.5 shrink-0 inline-block align-text-bottom mr-1" aria-hidden="true" />{$ui("Opening chat automatically copies the message so you can paste (Ctrl+V) and send.")}</p>
          </div>
        </div>

        {/* Slim Footer */}
        <div className="px-5 py-2.5 border-t border-border bg-muted flex items-center justify-between shrink-0">
          <p className="text-[10.5px] text-muted-foreground flex items-center gap-1">
            <i className="ri-shield-check-line text-emerald-600 dark:text-emerald-400 text-xs" />
            <span>{$ui("Employee sets password safely")}</span>
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 bg-card border border-border hover:bg-accent text-foreground rounded-lg text-xs font-medium transition-colors cursor-pointer shadow-2xs"
          >{$ui("Done")}</button>
        </div>
      </div>
    </div>
  );
}
