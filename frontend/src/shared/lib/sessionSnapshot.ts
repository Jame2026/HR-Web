const snapshots = new Map<string, unknown>();
let snapshotOwner = "";

export function bindSessionSnapshotsTo(ownerId: string) {
  if (ownerId === snapshotOwner) return;
  snapshots.clear();
  snapshotOwner = ownerId;
}

export function readSessionSnapshot<T>(key: string): T | undefined {
  return snapshots.get(key) as T | undefined;
}

export function writeSessionSnapshot<T>(key: string, value: T) {
  snapshots.set(key, value);
}
