import { uploadRequestFiles } from "@/shared/lib/requestAttachments";
export { readRequestFiles as readMissionFiles, requestFileFields as missionFileFields, type RequestAttachment as MissionAttachment } from "@/shared/lib/requestAttachments";

export function uploadMissionFiles(files: File[], employeeId?: string | null) {
  return uploadRequestFiles(files, { purpose: "mission", ownerId: employeeId || undefined });
}
