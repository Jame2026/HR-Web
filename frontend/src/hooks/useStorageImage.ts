import { useEffect, useState } from "react";
import { api } from "@/shared/lib/apiClient";

const pending = new Map<string, Promise<string>>();

export function resolveStorageImage(url: string): Promise<string> {
  // Blob and third-party images can still be rendered directly.
  if (!/^https?:\/\//i.test(url) || !/\/(?:avatars|documents|public|private)\//.test(url)) return Promise.resolve(url);
  const existing = pending.get(url);
  if (existing) return existing;
  const request = api.post<{ downloadUrl: string }>("/storage/download-url", { url })
    .then(({ downloadUrl }) => downloadUrl)
    .catch(() => url)
    .finally(() => pending.delete(url));
  pending.set(url, request);
  return request;
}

export function useStorageImage(url?: string | null) {
  const [resolved, setResolved] = useState<{ source: string; url: string }>();
  useEffect(() => {
    if (!url) return;
    let active = true;
    void resolveStorageImage(url).then((imageUrl) => {
      if (active) setResolved({ source: url, url: imageUrl });
    });
    return () => { active = false; };
  }, [url]);
  return resolved?.source === url ? resolved?.url : undefined;
}

export function useStorageImages(urls: readonly string[]) {
  const [resolved, setResolved] = useState<ReadonlyMap<string, string>>(() => new Map());
  useEffect(() => {
    let active = true;
    void Promise.all([...new Set(urls)].map(async (url) => [url, await resolveStorageImage(url)] as const))
      .then((entries) => {
        if (active) setResolved(new Map(entries));
      });
    return () => { active = false; };
  }, [urls]);
  return resolved;
}
