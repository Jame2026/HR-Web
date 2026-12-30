import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { api } from "@/shared/lib/apiClient";
import { AuthButton } from "../components/AuthButton";
import { AuthPageLayout } from "../components/AuthPageLayout";

export default function ForgotPasswordPage() {
  const $ui = useAppUiText();
  const [identifier, setIdentifier] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [requestStatus, setRequestStatus] = useState<"pending" | "approved" | "rejected" | null>(null);
  const pollTimerRef = useRef<any>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cooldown > 0) return;
    setError("");
    setLoading(true);
    try {
      const data: any = await api.post("/auth/password-reset/request", {
        identifier: identifier.trim(),
        companyHp: honeypot,
      });

      setCooldown(30);
      setRequestId(data?.requestId || null);
      setRequestStatus("pending");
    } catch (err: any) {
      if (err?.details?.retry_after_seconds || err?.statusCode === 429) {
        setCooldown(Number(err?.details?.retry_after_seconds || 60));
      }
      setError(err.message || appUiText("Failed to submit reset request"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!requestId || requestStatus !== "pending") return;
    let isMounted = true;

    const checkStatus = async () => {
      try {
        const data: any = await api.get(`/auth/password-reset/status/${requestId}`);
        if (!isMounted) return;
        if (data?.status === "approved" || data?.status === "rejected") {
          setRequestStatus(data.status);
          if (pollTimerRef.current) clearInterval(pollTimerRef.current);
        }
      } catch (err) {
        console.warn("Status check notice:", err);
      }
    };

    pollTimerRef.current = setInterval(checkStatus, 2500);

    return () => {
      isMounted = false;
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, [requestId, requestStatus]);

  return (
    <AuthPageLayout
      title={$ui("Forgot Password")}
      subtitle={requestStatus === "pending"
        ? $ui("Awaiting Admin Approval")
        : requestStatus === "approved"
        ? $ui("Request Approved")
        : requestStatus === "rejected"
        ? $ui("Request Declined")
        : $ui("Ask an admin to approve your reset")}
    >
      {requestStatus === "pending" ? (
        <div className="space-y-4">
          <div className="flex flex-col items-center rounded-xl border border-blue-100 bg-blue-50 p-4 text-center">
            <div className="mb-2 flex h-10 w-10 animate-pulse items-center justify-center rounded-full bg-blue-100 text-xl text-[#2161d1] dark:text-primary">
              <i className="ri-shield-user-line" />
            </div>
            <h2 className="text-sm font-bold text-[#2161d1] dark:text-primary">{$ui("Waiting for Admin Approval")}</h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-700">{$ui("Request for")}<span className="font-semibold text-slate-900">{identifier}</span>{$ui("is pending in the Admin Portal.")}</p>
            <div className="mt-3 flex items-center gap-2 rounded-full border border-blue-200 bg-white px-3 py-1.5 text-[11px] font-medium text-[#2161d1] shadow-sm dark:text-primary">
              <i className="ri-loader-4-line animate-spin text-sm" />
              <span>{$ui("Keep this page open to see when it is approved")}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => { setRequestId(null); setRequestStatus(null); }}
            className="h-11 w-full cursor-pointer rounded-full border border-slate-200 bg-slate-100 px-4 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-200 dark:hover:bg-accent"
          >{$ui("Cancel & Try Another Number/Email")}</button>
        </div>
      ) : requestStatus === "approved" ? (
        <div className="space-y-4">
          <div role="status" className="flex flex-col items-center rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-center">
            <i className="ri-mail-check-line mb-2 text-2xl text-emerald-600" aria-hidden="true" />
            <h2 className="text-sm font-bold text-emerald-800">{$ui("Request Approved")}</h2>
            <p className="mt-1 text-xs leading-relaxed text-emerald-700">{$ui("Open the reset link sent to your email. If you sign in with a phone number, ask your administrator for the link.")}</p>
          </div>
          <AuthButton asChild>
            <Link to="/login">{$ui("Back to Sign In")}</Link>
          </AuthButton>
        </div>
      ) : requestStatus === "rejected" ? (
        <div className="space-y-4">
          <div className="flex flex-col items-center rounded-xl border border-rose-100 bg-rose-50 p-4 text-center">
            <i className="ri-close-circle-line mb-2 text-2xl text-rose-500" />
            <h2 className="text-sm font-bold text-rose-800 dark:text-rose-200">{$ui("Request Declined")}</h2>
            <p className="mt-1 text-xs leading-relaxed text-rose-600">{$ui("Your reset request was declined by an administrator. Please reach out to HR.")}</p>
          </div>
          <AuthButton asChild>
            <Link to="/login">{$ui("Back to Sign In")}</Link>
          </AuthButton>
        </div>
      ) : (
        <>
          {error && <div role="alert" className="mb-4 rounded-md border border-red-100 bg-red-50 p-3 text-xs text-red-600">{$ui(error)}</div>}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div style={{ display: "none", position: "absolute", left: "-9999px" }} aria-hidden="true">
              <label htmlFor="company_hp">{$ui("Do not fill this")}</label>
              <input
                id="company_hp"
                type="text"
                name="company_hp"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="reset-identifier" className="mb-2 block text-[13px] font-semibold text-slate-800">{$ui("Phone Number or Email")}</label>
              <div className="relative">
                <i aria-hidden="true" className="ri-user-shared-line pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-lg text-slate-500" />
                <input
                  id="reset-identifier"
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="h-12 w-full rounded-md border border-[#cbd5e1] bg-[#fbfdff] pl-11 pr-4 text-sm text-slate-800 outline-none transition-all placeholder:text-slate-400 focus:border-[#2474e5] focus:bg-white focus:ring-2 focus:ring-blue-100 dark:focus:ring-primary/30"
                  placeholder={$ui("e.g. 0882446786 or admin@company.com")}
                  autoComplete="username"
                />
              </div>
            </div>
            <AuthButton
              type="submit"
              disabled={loading || !identifier.trim() || cooldown > 0}
            >
              {loading ? (
                <>
                  <i className="ri-loader-4-line animate-spin" />
                  <span>{$ui("Submitting...")}</span>
                </>
              ) : cooldown > 0 ? (
                <>
                  <i className="ri-time-line" />
                  <span>{$ui("Please wait")}{" "}{cooldown}s...</span>
                </>
              ) : (
                $ui("Request Admin Approval")
              )}
            </AuthButton>
          </form>
          <p className="mt-7 text-center text-sm text-slate-500">{$ui("Remembered your password?")}{" "}<Link to="/login" className="font-semibold text-[#2161d1] hover:underline dark:text-primary">{$ui("Sign in")}</Link>
          </p>
        </>
      )}
    </AuthPageLayout>
  );
}
