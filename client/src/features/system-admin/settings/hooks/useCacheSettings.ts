import { useState, useEffect, useCallback } from "react";
import { settingsAuthHeader } from "@/features/system-admin/settings/services/authHeader";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import {
  fetchCacheStatusAndConfig,
  postToggleCache,
  postClearCache,
  postRunBenchmark,
  postTestConnection,
  postUpdateConfig,
} from "./cacheApiService";

export interface CacheStatus {
  enabled: boolean;
  connected: boolean;
  provider: string;
  latencyMs: number;
  l1CachedItems: number;
  clusterPubSub: boolean;
  endpoint: string;
}

export interface RedisConnectionConfig {
  redisUrl: string;
  isTls: boolean;
  isCustom: boolean;
}

export function useCacheSettings(actorName: string) {
  const [status, setStatus] = useState<CacheStatus>({
    enabled: true,
    connected: false,
    provider: "Upstash Serverless Redis (AWS)",
    latencyMs: 0,
    l1CachedItems: 0,
    clusterPubSub: true,
    endpoint: "Upstash Cloud",
  });

  const [config, setConfig] = useState<RedisConnectionConfig>({
    redisUrl: "",
    isTls: true,
    isCustom: false,
  });

  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [benchmarking, setBenchmarking] = useState(false);
  const [testingConnection, setTestingConnection] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);

  const getAuthHeader = useCallback(() => settingsAuthHeader(), []);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const authHeader = await getAuthHeader();
      const res = await fetchCacheStatusAndConfig(authHeader);
      if (res.status) setStatus(res.status);
      if (res.config) setConfig(res.config);
    } catch (err: any) {
      console.warn("Failed to load cache status/config:", err?.message || err);
    } finally {
      setLoading(false);
    }
  }, [getAuthHeader]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const toggleCache = useCallback(
    async (nextEnabled: boolean) => {
      setToggling(true);
      try {
        const authHeader = await getAuthHeader();
        await postToggleCache(authHeader, nextEnabled);

        setStatus((prev) => ({ ...prev, enabled: nextEnabled }));
        toast(
          "Cache Updated",
          `Global Redis caching has been ${nextEnabled ? "enabled" : "disabled"} across all servers.`,
          "success"
        );

        logActivity({
          module: "settings",
          action: "updated",
          entityType: "system_setting",
          entityId: null,
          actorName,
          actorRole: "admin",
          description: `Global Redis caching ${nextEnabled ? "enabled" : "disabled"}`,
        });
      } catch (err: any) {
        toast("Error", err?.message || "Failed to toggle cache.", "error");
      } finally {
        setToggling(false);
      }
    },
    [getAuthHeader, actorName]
  );

  const clearCache = useCallback(async () => {
    setClearing(true);
    try {
      const authHeader = await getAuthHeader();
      await postClearCache(authHeader);

      setStatus((prev) => ({ ...prev, l1CachedItems: 0 }));
      toast(
        "Cache Purged",
        "Global Redis & In-Memory caches purged successfully across all cluster nodes.",
        "success"
      );

      logActivity({
        module: "settings",
        action: "deleted",
        entityType: "cache",
        entityId: null,
        actorName,
        actorRole: "admin",
        description: "Global Redis & Node cache purged by administrator",
      });
    } catch (err: any) {
      toast("Error", err?.message || "Failed to clear cache.", "error");
    } finally {
      setClearing(false);
    }
  }, [getAuthHeader, actorName]);

  const runBenchmark = useCallback(async () => {
    setBenchmarking(true);
    try {
      const authHeader = await getAuthHeader();
      const json = await postRunBenchmark(authHeader);

      setStatus((prev) => ({ ...prev, latencyMs: json.latencyMs }));
      toast(
        "Benchmark Complete",
        `Live roundtrip to Cloud Redis: ${json.latencyMs}ms`,
        "success"
      );
    } catch (err: any) {
      toast("Benchmark Failed", err?.message || "Could not ping Redis.", "error");
    } finally {
      setBenchmarking(false);
    }
  }, [getAuthHeader]);

  const testConnection = useCallback(
    async (targetUrl: string, isTls: boolean) => {
      setTestingConnection(true);
      try {
        const authHeader = await getAuthHeader();
        const json = await postTestConnection(authHeader, targetUrl, isTls);

        toast(
          "Connection Verified",
          `Success! Ping latency: ${json.latencyMs}ms. Ready to save.`,
          "success"
        );
        return { ok: true, latencyMs: json.latencyMs };
      } catch (err: any) {
        toast("Connection Failed", err?.message || "Could not connect to Redis.", "error");
        return { ok: false, error: err?.message };
      } finally {
        setTestingConnection(false);
      }
    },
    [getAuthHeader]
  );

  const updateConfig = useCallback(
    async (newUrl: string, isTls: boolean) => {
      setSavingConfig(true);
      try {
        const authHeader = await getAuthHeader();
        const json = await postUpdateConfig(authHeader, newUrl, isTls);

        setConfig({ redisUrl: newUrl, isTls, isCustom: true });
        toast("Redis Reconnected", json.message || "Configuration saved and active.", "success");

        logActivity({
          module: "settings",
          action: "updated",
          entityType: "system_setting",
          entityId: null,
          actorName,
          actorRole: "admin",
          description: "Redis connection configuration updated live",
        });

        await loadStatus();
        return { ok: true };
      } catch (err: any) {
        toast("Update Failed", err?.message || "Could not save Redis settings.", "error");
        return { ok: false, error: err?.message };
      } finally {
        setSavingConfig(false);
      }
    },
    [getAuthHeader, actorName, loadStatus]
  );

  return {
    status,
    config,
    loading,
    toggling,
    clearing,
    benchmarking,
    testingConnection,
    savingConfig,
    loadStatus,
    toggleCache,
    clearCache,
    runBenchmark,
    testConnection,
    updateConfig,
  };
}
