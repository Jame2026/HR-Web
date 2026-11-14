import LanguageSwitcher from "@/components/layout/topbar/LanguageSwitcher";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useRef, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "@/shared/lib/apiClient";

export default function ForgotPasswordPage() {
  const $ui = useAppUiText();
  const [identifier, setIdentifier] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [requestStatus, setRequestStatus] = useState<"pending" | "approved" | "rejected" | null>(null);
  const navigate = useNavigate();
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

      // Enforce a minimum 30-second cooldown between legitimate requests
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

  const handleApprovedRedirect = useCallback((link: string) => {
    setRequestStatus("approved");
    if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    if (link.includes("token_hash=")) {
      const urlObj = new URL(link, window.location.origin);
      navigate(`/reset-password${urlObj.search}`, { replace: true });
    } else if (link.startsWith("http")) {
      window.location.href = link;
    } else {
      navigate(link, { replace: true });
    }
  }, [navigate]);

  useEffect(() => {
    if (!requestId || requestStatus !== "pending") return;
    let isMounted = true;

    const checkStatus = async () => {
      try {
        const data: any = await api.get(`/auth/password-reset/status/${requestId}`);
        if (!isMounted) return;
        if (data?.status === "approved" && data?.resetLink) {
          handleApprovedRedirect(data.resetLink);
        } else if (data?.status === "rejected") {
          setRequestStatus("rejected");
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
  }, [requestId, requestStatus, handleApprovedRedirect]);

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-[#F5F5F0] p-4 pt-20 pb-8 font-sans">
      <div className="absolute right-4 top-4"><LanguageSwitcher /></div>
      <div className="w-full max-w-md bg-white rounded-2xl p-8 md:p-10 border border-border shadow-xs">
        <div className="text-center mb-8">
          <img src="/logo-mark.png" alt="HRM_OPS Logo" className="w-20 h-20 object-contain mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-[#1A1A1A]">{$ui("Forgot Password")}</h1>
          <p className="text-[13px] text-muted-foreground mt-1">
            {requestStatus === "pending" ? $ui("Awaiting Admin Approval") : requestStatus === "rejected" ? $ui("Request Declined") : $ui("Ask an admin to approve your reset")}
          </p>
        </div>

        {requestStatus === "pending" ? (
          <div className="space-y-6">
            <div className="flex flex-col items-center text-center p-6 bg-blue-50/60 border border-blue-100 rounded-2xl">
              <div className="w-12 h-12 rounded-full bg-blue-100 text-primary flex items-center justify-center text-xl mb-3 animate-pulse">
                <i className="ri-shield-user-line" />
              </div>
              <h3 className="text-sm font-bold text-primary">{$ui("Waiting for Admin Approval")}</h3>
              <p className="text-[12.5px] text-foreground mt-2 leading-relaxed">{$ui("Request for")}<span className="font-semibold text-foreground">{identifier}</span>{$ui("is pending in the Admin Portal.")}</p>
              <div className="mt-4 flex items-center gap-2 px-3 py-1.5 bg-white rounded-full border border-blue-200/80 shadow-2xs text-xs text-primary font-medium">
                <i className="ri-loader-4-line animate-spin text-sm" />
                <span>{$ui("Keep this page open — it will auto-redirect once approved")}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => { setRequestId(null); setRequestStatus(null); }}
              className="w-full py-2.5 bg-muted text-foreground rounded-lg text-[13px] font-semibold hover:bg-slate-200 transition-all cursor-pointer"
            >{$ui("Cancel & Try Another Number/Email")}</button>
          </div>
        ) : requestStatus === "rejected" ? (
          <div className="space-y-6">
            <div className="flex flex-col items-center text-center p-6 bg-rose-50 border border-rose-100 rounded-2xl">
              <i className="ri-close-circle-line text-3xl text-rose-500 mb-2" />
              <h3 className="text-sm font-bold text-rose-800">{$ui("Request Declined")}</h3>
              <p className="text-[12.5px] text-rose-600 mt-1 leading-relaxed">{$ui("Your reset request was declined by an administrator. Please reach out to HR.")}</p>
            </div>
            <Link to="/login" className="w-full block text-center py-2.5 bg-primary text-primary-foreground rounded-lg text-[13px] font-semibold hover:bg-[#1F336A] transition-all">{$ui("Back to Sign In")}</Link>
          </div>
        ) : (
          <>
            {error && <div className="mb-4 p-3 bg-red-50 border border-red-100 rounded-lg text-[12px] text-red-600">{$ui(error)}</div>}
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Invisible anti-bot honeypot field */}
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
                <label className="block text-[12px] font-semibold text-foreground mb-1.5">{$ui("Phone Number or Email")}</label>
                <div className="relative">
                  <i className="ri-user-shared-line absolute left-3.5 top-1/2 -translate-y-1/2 text-base text-muted-foreground pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-border text-[13px] text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-all"
                    placeholder={$ui("e.g. 0882446786 or admin@company.com")}
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading || !identifier.trim() || cooldown > 0}
                className="w-full py-2.5 bg-primary text-primary-foreground rounded-lg text-[13px] font-semibold hover:bg-[#1F336A] active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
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
              </button>
            </form>
            <p className="text-center text-[12px] text-muted-foreground mt-6">{$ui("Remembered your password?")}<Link to="/login" className="text-primary font-semibold hover:underline">{$ui("Sign in")}</Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
