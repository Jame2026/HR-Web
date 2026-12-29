// apiClient deduplicates GETs by endpoint across hook remounts.
let writeGeneration = 0;
const mountedReads = new Set<() => Promise<void>>();

// Only signal invalidation: each mounted reader owns its branch and access checks.
export function notifyOrphanedWrite() {
  writeGeneration++;
  for (const refresh of mountedReads) void refresh();
}

export function recycleBinEndpoint(branchId?: string) {
  const query = new URLSearchParams();
  if (branchId) query.set("branchId", branchId);
  if (writeGeneration) query.set("generation", String(writeGeneration));
  const params = query.toString();
  return params ? `/recycle-bin?${params}` : "/recycle-bin";
}

// A confirmed write invalidates older snapshots immediately, even during the debounce.
export function createRecycleBinReads(read: (silent: boolean, isCurrent: () => boolean) => Promise<void>) {
  let version = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function invalidate() {
    clearTimeout(timer);
    version++;
  }

  function loadItems() {
    invalidate();
    const id = version;
    return read(false, () => id === version);
  }

  function mount() {
    // A replacement foreground read must also settle loading on failure.
    mountedReads.add(loadItems);
    void loadItems();
    return () => {
      mountedReads.delete(loadItems);
      invalidate();
    };
  }

  function reconcile() {
    writeGeneration++;
    invalidate();
    const id = version;
    // Pick up cascades and rows beyond the server's 500-row cap after a burst of writes.
    timer = setTimeout(() => void read(true, () => id === version), 750);
  }

  return { mount, loadItems, reconcile, invalidate };
}
