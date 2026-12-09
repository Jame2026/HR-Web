import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { api } from "@/shared/lib/apiClient";

async function callAuth(body: Record<string, unknown>) {
  const data = await api.post<any>("/auth/webauthn/register", {
    ...body,
    rpID: window.location.hostname,
    origin: window.location.origin,
  });
  if (data?.error) throw new Error(data.error);
  return data;
}

async function callAuthn(body: Record<string, unknown>) {
  const data = await api.post<any>("/auth/webauthn/authenticate", {
    ...body,
    rpID: window.location.hostname,
    origin: window.location.origin,
  });
  if (data?.error) throw new Error(data.error);
  return data;
}


