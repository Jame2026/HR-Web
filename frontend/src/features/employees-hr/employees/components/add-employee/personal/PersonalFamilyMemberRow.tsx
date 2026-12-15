import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { HistoryEntry, HistoryField } from "./HistoryEntry";
import { memo, useState } from "react";
import { uploadFileToS3 } from "@/lib/s3-storage";
import { useEmployeeUploadOwner } from "../uploadOwnerContext";
import { toast } from "@/components/Toast";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import type { EmployeeFamilyMemberItem } from "../../../types";

interface PersonalFamilyMemberRowProps {
  member: EmployeeFamilyMemberItem;
  idx: number;
  onUpdate: (idx: number, updated: EmployeeFamilyMemberItem) => void;
  onRemove: (idx: number) => void;
}

export const PersonalFamilyMemberRow = memo(function PersonalFamilyMemberRow({
  member,
  idx,
  onUpdate,
  onRemove,
}: PersonalFamilyMemberRowProps) {
  const $ui = useAppUiText();
  const uploadOwner = useEmployeeUploadOwner();
  const [uploading, setUploading] = useState(false);

  const handleFileUpload = async (file: File) => {
    setUploading(true);
    try {
      const s3Item = await uploadFileToS3(file, { purpose: "employee-profile", ownerId: uploadOwner });
      onUpdate(idx, { ...member, attachment: s3Item.url });
      toast(appUiText("Stored on AWS S3"), appUiText("Saved {{value0}} to AWS S3.", { value0: (file.name) }), "success");
    } catch (err) {
      console.error("Family doc S3 upload error:", err);
      toast(appUiText("Upload Failed"), appUiText("Could not upload document to AWS S3"), "error");
    } finally {
      setUploading(false);
    }
  };

  return (
    <HistoryEntry title={$ui("Family member")} index={idx} onRemove={() => onRemove(idx)}>
      <HistoryField label={$ui("Name")}>
        <input
          type="text"
          value={member.name}
          onChange={(e) => onUpdate(idx, { ...member, name: e.target.value })}
          placeholder={$ui("Name")}
          className="w-full px-2 py-1 rounded-lg border border-border bg-white text-xs font-medium focus:outline-none focus:border-primary"
        />
      </HistoryField>
      <HistoryField label={$ui("Relationship")}>
        <select
          value={member.relationship}
          onChange={(e) => onUpdate(idx, { ...member, relationship: e.target.value })}
          className="w-full px-2 py-1 rounded-lg border border-border bg-white text-xs font-semibold focus:outline-none focus:border-primary"
        >
          <option value="Spouse">{$ui("Spouse")}</option>
          <option value="Child">{$ui("Child")}</option>
          <option value="Father">{$ui("Father")}</option>
          <option value="Mother">{$ui("Mother")}</option>
          <option value="Brother">{$ui("Brother")}</option>
          <option value="Sister">{$ui("Sister")}</option>
          <option value="Other">{$ui("Other")}</option>
        </select>
      </HistoryField>
      <HistoryField label={$ui("Date of Birth")}>
        <DatePickerDMY
          value={member.date_of_birth}
          onChange={(iso) => onUpdate(idx, { ...member, date_of_birth: iso })}
          className="w-full px-2 py-1 rounded-lg border border-border bg-white text-xs focus:outline-none focus:border-primary"
        />
      </HistoryField>
      <HistoryField label={$ui("Gender")}>
        <select
          value={member.gender || "Male"}
          onChange={(e) => onUpdate(idx, { ...member, gender: e.target.value })}
          className="w-full px-2 py-1 rounded-lg border border-border bg-white text-xs font-medium focus:outline-none focus:border-primary"
        >
          <option value="Male">{$ui("Male")}</option>
          <option value="Female">{$ui("Female")}</option>
        </select>
      </HistoryField>
      <HistoryField label={$ui("Nationality")}>
        <input
          type="text"
          value={member.nationality || "Khmer"}
          onChange={(e) => onUpdate(idx, { ...member, nationality: e.target.value })}
          placeholder={$ui("Khmer")}
          className="w-full px-2 py-1 rounded-lg border border-border bg-white text-xs focus:outline-none focus:border-primary"
        />
      </HistoryField>
      <HistoryField label={$ui("Tax Filing")}>
        <input
          type="checkbox"
          checked={Boolean(member.tax_filing)}
          onChange={(e) => onUpdate(idx, { ...member, tax_filing: e.target.checked })}
          className="w-4 h-4 rounded text-primary focus:ring-primary border-input cursor-pointer"
        />
      </HistoryField>
      <HistoryField label={$ui("Phone Number")}>
        <input
          type="text"
          value={member.phone_number || ""}
          onChange={(e) => onUpdate(idx, { ...member, phone_number: e.target.value })}
          placeholder={$ui("Phone")}
          className="w-full px-2 py-1 rounded-lg border border-border bg-white text-xs font-mono focus:outline-none focus:border-primary"
        />
      </HistoryField>
      <HistoryField label={$ui("Remark")} wide>
        <textarea rows={2}
          value={member.remark}
          onChange={(e) => onUpdate(idx, { ...member, remark: e.target.value })}
          placeholder={$ui("Remark")}
          className="w-full px-2 py-1 rounded-lg border border-border bg-white text-xs focus:outline-none focus:border-primary"
        />
      </HistoryField>
      <HistoryField label={$ui("Attachment")} wide>
        {uploading ? (
          <div className="flex items-center gap-1.5 text-blue-600 text-[10px] font-bold py-1">
            <i className="ri-loader-4-line animate-spin text-sm" />
            <span>{$ui("AWS S3...")}</span>
          </div>
        ) : member.attachment ? (
          <div className="flex items-center justify-between gap-1.5 p-1 rounded-lg bg-blue-50/70 border border-blue-200/80">
            <a
              href={member.attachment}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 text-[10px] font-bold text-primary hover:underline truncate max-w-[120px]"
              title={$ui("View on AWS S3")}
            >
              <i className="ri-file-text-line text-blue-500" />
              <span className="truncate">{$ui("View")}</span>
            </a>
            <button
              type="button"
              onClick={() => onUpdate(idx, { ...member, attachment: "" })}
              className="text-muted-foreground hover:text-rose-600 cursor-pointer text-xs"
              title={$ui("Remove attachment")}
            >
              <i className="ri-close-line" />
            </button>
          </div>
        ) : (
          <input
            type="file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileUpload(file);
            }}
            className="w-full text-[10px] text-muted-foreground file:mr-2 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-[10px] file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
          />
        )}
      </HistoryField>
    </HistoryEntry>
  );
});
