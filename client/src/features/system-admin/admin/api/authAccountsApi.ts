import type { AuthAccountsResult } from "../types";
import {
  readFunctionJson,
  getFreshAccessToken,
  forceRefreshAccessToken,
} from "../tokenUtils";

export async function listAuthAccounts(): Promise<AuthAccountsResult> {
  let accessToken = await getFreshAccessToken();
  if (!accessToken) return { accounts: [], assignments: null };

  const callFunction = async (token: string | null) => {
    if (!token) return null;
    return fetch(`${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/list-auth-users`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY,
      },
    });
  };

  try {
    let res = await callFunction(accessToken);
    if (res?.status === 401) {
      accessToken = await forceRefreshAccessToken();
      res = await callFunction(accessToken);
    }
    if (!res) return { accounts: [], assignments: null };
    const result = await readFunctionJson(res);
    if (!res.ok || result.error) {
      return { accounts: [], assignments: null };
    }
    return {
      accounts: Array.isArray(result.users) ? result.users : [],
      assignments: Array.isArray(result.assignments) ? result.assignments : null,
      deleted_assignments: Array.isArray(result.deleted_assignments) ? result.deleted_assignments : null,
      orphaned_auth_user_ids: Array.isArray(result.orphaned_auth_user_ids)
        ? result.orphaned_auth_user_ids
        : null,
    };
  } catch (err) {
    console.warn("Notice: Auth accounts fetch error:", err);
    return { accounts: [], assignments: null, deleted_assignments: null, orphaned_auth_user_ids: null };
  }
}
