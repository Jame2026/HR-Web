import { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { useCacheSettings } from "../hooks/useCacheSettings";
import { CacheOverviewCard } from "./cache/CacheOverviewCard";
import { CacheConnectionForm } from "./cache/CacheConnectionForm";

export function CachePerformanceSection() {
  const { user } = useAuth();
  const actorName =
    (user?.user_metadata?.display_name as string) || user?.email || "Unknown";

  const {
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
  } = useCacheSettings(actorName);

  const [isEditingConnection, setIsEditingConnection] = useState(false);
  const [inputUrl, setInputUrl] = useState("");
  const [inputTls, setInputTls] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; latencyMs?: number; error?: string } | null>(null);

  useEffect(() => {
    if (config?.redisUrl) {
      setInputUrl(config.redisUrl);
      setInputTls(config.isTls);
    }
  }, [config]);

  const handleTest = async () => {
    setTestResult(null);
    const result = await testConnection(inputUrl, inputTls);
    setTestResult(result);
  };

  const handleSave = async () => {
    const res = await updateConfig(inputUrl, inputTls);
    if (res.ok) {
      setIsEditingConnection(false);
      setTestResult(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-[#253C7D] dark:border-blue-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="w-full space-y-6">
      <CacheOverviewCard
        status={status}
        toggling={toggling}
        clearing={clearing}
        benchmarking={benchmarking}
        toggleCache={toggleCache}
        clearCache={clearCache}
        runBenchmark={runBenchmark}
        isEditingConnection={isEditingConnection}
        setIsEditingConnection={setIsEditingConnection}
        loadStatus={loadStatus}
      />

      {isEditingConnection && (
        <CacheConnectionForm
          inputUrl={inputUrl}
          setInputUrl={setInputUrl}
          inputTls={inputTls}
          setInputTls={setInputTls}
          showPassword={showPassword}
          setShowPassword={setShowPassword}
          testResult={testResult}
          setTestResult={setTestResult}
          testingConnection={testingConnection}
          savingConfig={savingConfig}
          handleTest={handleTest}
          handleSave={handleSave}
          endpoint={status.endpoint}
        />
      )}
    </div>
  );
}
