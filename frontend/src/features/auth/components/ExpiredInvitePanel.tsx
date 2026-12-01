import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/shared/lib/apiClient";
import { AuthButton } from "./AuthButton";

export function ExpiredInvitePanel() {
  const $ui = useAppUiText();
  const [identifier, setIdentifier] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "sent" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [showRequestForm, setShowRequestForm] = useState(false);

  const isPhone = !identifier.includes("@") && identifier.replace(/\D/g, "").length >= 3;

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = identifier.trim();
    if (!clean) return;
    setStatus("loading");
    setErrorMsg("");
    try {
      await api.post("/auth/password-reset/request", { identifier: clean });
      setStatus("sent");
    } catch (err: any) {
      setErrorMsg(err.message || "Could not submit request. Please try again.");
      setStatus("error");
    }
  };

  if (status === "sent") {
    return (
      <>
        <div className="flex flex-col items-center rounded-2xl border border-emerald-100 bg-emerald-50 p-6 text-center">
          <i className={isPhone ? "ri-phone-check-line mb-3 text-3xl text-emerald-500" : "ri-mail-check-line mb-3 text-3xl text-emerald-500"} />
          <p className="mb-1 text-sm font-semibold text-emerald-800 dark:text-emerald-200">{$ui("Request Sent!")}</p>
          <p className="text-sm leading-relaxed text-emerald-700">
            {isPhone
              ? $ui("Your request has been submitted to your administrator. Once approved, you will receive a new setup link via Telegram.")
              : $ui("Your request has been sent to the administrator. Once approved, you'll receive a fresh invite link in your email within 24 hours.")}
          </p>
        </div>
        <AuthButton asChild className="mt-6">
          <Link to="/login">{$ui("Back to Sign In")}</Link>
        </AuthButton>
      </>
    );
  }

  return (
    <>
      <div className="mb-5 flex flex-col items-center rounded-2xl border border-emerald-200/80 bg-emerald-50/80 p-5 dark:border-emerald-800/60 dark:bg-emerald-950/40 text-center">
        <div className="mb-2.5 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100/90 dark:bg-emerald-900/50">
          <i className="ri-shield-check-line text-2xl text-emerald-600" />
        </div>
        <p className="mb-1 text-sm font-semibold text-emerald-900 dark:text-emerald-200">{$ui("This link has already been used")}</p>
        <p className="text-sm leading-relaxed text-emerald-800 dark:text-emerald-300">{$ui("For security, setup links can only be used")}<strong>{$ui("once")}</strong>{$ui(". If you have already set up your password, please sign in below.")}</p>
      </div>

      <AuthButton asChild>
        <Link to="/login">{$ui("Sign In to Your Account")}</Link>
      </AuthButton>

      <div className="mt-6 border-t border-slate-200 pt-4 text-center">
        {!showRequestForm ? (
          <button
            type="button"
            onClick={() => setShowRequestForm(true)}
            className="cursor-pointer text-sm text-slate-500 hover:text-[#2161d1] hover:underline dark:hover:text-primary"
          >{$ui("Didn't set your password yet? Request a fresh link")}</button>
        ) : (
          <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-left dark:bg-muted">
            <p className="mb-3 text-sm font-medium text-slate-700">{$ui("Request a fresh invitation link:")}</p>
            <form onSubmit={handleRequest} className="space-y-3">
              <div className="relative">
                <i
                  aria-hidden="true"
                  className={`${
                    isPhone ? "ri-phone-line" : "ri-mail-line"
                  } pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg text-slate-500`}
                />
                <input
                  type="text"
                  required
                  aria-label={$ui("Work email or phone number")}
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={$ui("Work email or phone number")}
                  className="h-12 w-full rounded-md border border-[#cbd5e1] bg-white pl-11 pr-4 font-sans text-sm text-slate-800 outline-none transition-all placeholder:text-slate-400 focus:border-[#2474e5] focus:ring-2 focus:ring-blue-100 dark:focus:ring-primary/30"
                />
              </div>
              {status === "error" && <p role="alert" className="text-sm text-red-600">{errorMsg}</p>}
              <AuthButton
                type="submit"
                disabled={status === "loading"}
                className="h-11 text-sm"
              >
                {status === "loading" ? $ui("Sending...") : $ui("Request Fresh Link")}
              </AuthButton>
            </form>
          </div>
        )}
      </div>
    </>
  );
}
