import { api } from "@/shared/lib/apiClient";

export interface ResetTokenResolveResult {
  /** True when a usable one-time token is present in the URL */
  hasSession: boolean;
  email: string;
}

/**
 * Resolves the one-time reset/invite token from the URL. The local auth stack
 * issues links of the form `/reset-password?token=...`; after the password is
 * set, the user signs in with their new password (no session is pre-created).
 */
export async function resolveResetPasswordSession(): Promise<ResetTokenResolveResult> {
  const searchParams = new URLSearchParams(window.location.search);

  const token = searchParams.get("token");
  if (token) {
    try {
      const preview = await api.get<{ valid: boolean; email: string | null }>(
        `/auth/reset-password/preview/${encodeURIComponent(token)}`
      );
      if (preview?.valid) {
        return { hasSession: true, email: preview.email || "" };
      }
    } catch {
      // Fall through: still allow the form so the submit can surface the error
    }
    return { hasSession: true, email: "" };
  }

  // Legacy link shapes (token_hash / code / hash tokens) are no longer valid
  // once the Supabase auth stack is removed.
  return { hasSession: false, email: "" };
}
