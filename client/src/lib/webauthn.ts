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

export async function registerDeviceFingerprint(deviceLabel: string): Promise<void> {
  const { options } = await callAuth({ step: "options" });
  const response = await startRegistration({ optionsJSON: options });
  await callAuth({ step: "verify", response, deviceLabel });
}

export async function verifyDeviceFingerprint(): Promise<void> {
  const { options } = await callAuthn({ step: "options" });
  const response = await startAuthentication({ optionsJSON: options });
  await callAuthn({ step: "verify", response });
}
