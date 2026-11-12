import type { CacheStatus, RedisConnectionConfig } from "./useCacheSettings";

export async function fetchCacheStatusAndConfig(authHeader: Record<string, string>): Promise<{
  status?: CacheStatus;
  config?: RedisConnectionConfig;
}> {
  const [statusRes, configRes] = await Promise.all([
    fetch("/api/settings/cache/status", {
      headers: { "Content-Type": "application/json", ...authHeader },
    }),
    fetch("/api/settings/cache/config", {
      headers: { "Content-Type": "application/json", ...authHeader },
    }),
  ]);

  const statusJson = await statusRes.json();
  const configJson = await configRes.json();

  return {
    status: statusJson.ok && statusJson.data ? statusJson.data : undefined,
    config: configJson.ok && configJson.data ? configJson.data : undefined,
  };
}

export async function postToggleCache(authHeader: Record<string, string>, nextEnabled: boolean) {
  const res = await fetch("/api/settings/cache/toggle", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeader,
    },
    body: JSON.stringify({ enabled: nextEnabled }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || "Failed to update cache setting");
  return json;
}

export async function postClearCache(authHeader: Record<string, string>) {
  const res = await fetch("/api/settings/cache/clear", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeader,
    },
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || "Failed to clear cache");
  return json;
}

export async function postRunBenchmark(authHeader: Record<string, string>): Promise<{ latencyMs: number }> {
  const res = await fetch("/api/settings/cache/benchmark", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeader,
    },
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || "Benchmark failed");
  return json;
}

export async function postTestConnection(
  authHeader: Record<string, string>,
  redisUrl: string,
  isTls: boolean
): Promise<{ latencyMs: number }> {
  const res = await fetch("/api/settings/cache/test-connection", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeader,
    },
    body: JSON.stringify({ redisUrl, isTls }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || "Connection failed");
  return json;
}

export async function postUpdateConfig(
  authHeader: Record<string, string>,
  redisUrl: string,
  isTls: boolean
): Promise<{ message?: string }> {
  const res = await fetch("/api/settings/cache/update-config", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeader,
    },
    body: JSON.stringify({ redisUrl, isTls }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || "Failed to update configuration");
  return json;
}
