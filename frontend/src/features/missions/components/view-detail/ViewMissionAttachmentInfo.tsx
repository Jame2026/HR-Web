import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState } from "react";
import { updateMissionAttachment } from "../../services/missionService";
import { MissionFilePicker } from "../create-mission/CreateMissionAttachmentSection";
import { missionFileFields, readMissionFiles, uploadMissionFiles, type MissionAttachment } from "../../services/missionAttachments";
import { AttachmentRow } from "@/shared/components/ui/AttachmentRow";

interface ViewMissionAttachmentInfoProps {
  missionId: string;
  canEdit: boolean;
  /** The employee the mission belongs to; uploads are filed under them. */
  employeeId?: string | null;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  onAttachmentUpdated?: (url: string | null, name: string | null) => void;
}

export const ViewMissionAttachmentInfo: React.FC<ViewMissionAttachmentInfoProps> = ({
  missionId,
  canEdit,
  employeeId,
  attachmentUrl: initialUrl,
  attachmentName: initialName,
  onAttachmentUpdated,
}) => {
  const $ui = useAppUiText();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const files = readMissionFiles(initialUrl, initialName).map(file => ({
    ...file, name: file.name || $ui("Attached Document"),
  }));

  async function save(retained: MissionAttachment[], additions: File[] = []) {
    if (!canEdit || busy) return;
    setBusy(true);
    setError("");
    try {
      const uploaded = await uploadMissionFiles(additions, employeeId);
      const { attachmentUrl, attachmentName } = missionFileFields([...retained, ...uploaded]);
      await updateMissionAttachment(missionId, {
        attachment_url: attachmentUrl ?? "",
        attachment_name: attachmentName ?? "",
      });
      onAttachmentUpdated?.(attachmentUrl, attachmentName);
    } catch (err) {
      setError(err instanceof Error ? err.message : $ui("Failed to save changes."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 pt-4">
      <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("ATTACHMENT INFO")}</h3>

      <div className="grid grid-cols-1 sm:grid-cols-[180px_minmax(0,1fr)] gap-4 items-start text-xs">
        <div className="text-foreground font-normal pt-2">{$ui("Attachment")}</div>

        <div className="space-y-2 min-w-0">
          {canEdit && <MissionFilePicker disabled={busy} existingNames={files.map(file => file.name)}
            onSelect={added => void save(files, added)} />}
          {error && <p className="text-rose-600" role="alert">{error}</p>}
          {!canEdit && !files.length && "—"}
          {files.map(file => (
            <AttachmentRow key={file.url} clickable name={file.name} url={file.url}
              removeLabel={$ui("Remove attachment")}
              onRemove={!canEdit || busy ? undefined : () => void save(files.filter(item => item.url !== file.url))}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

