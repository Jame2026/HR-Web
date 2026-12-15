import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { HistoryEntry, HistoryField } from "./HistoryEntry";
import { memo, useState } from "react";
import { uploadFileToS3 } from "@/lib/s3-storage";
import { useEmployeeUploadOwner } from "../uploadOwnerContext";
import { toast } from "@/components/Toast";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import type { PersonalSectionProps } from "./types";

export const PersonalTrainingSection = memo(function PersonalTrainingSection({
  form,
  onChange,
}: PersonalSectionProps) {
  const $ui = useAppUiText();
  const uploadOwner = useEmployeeUploadOwner();
  const [uploadingIdx, setUploadingIdx] = useState<number | null>(null);

  const handleFileUpload = async (file: File, idx: number) => {
    setUploadingIdx(idx);
    try {
      const s3Item = await uploadFileToS3(file, { purpose: "employee-training", ownerId: uploadOwner });
      const updated = [...(form.training_history || [])];
      updated[idx] = { ...updated[idx], attachment: s3Item.url };
      onChange("training_history", updated);
      toast(appUiText("Stored on AWS S3"), appUiText("Saved {{value0}} to AWS S3.", { value0: (file.name) }), "success");
    } catch (err) {
      console.error("Training doc S3 upload error:", err);
      toast(appUiText("Upload Failed"), appUiText("Could not upload training document to AWS S3"), "error");
    } finally {
      setUploadingIdx(null);
    }
  };

  const handleAdd = () => {
    const current = form.training_history || [];
    onChange("training_history", [
      ...current,
      {
        institue: "",
        subject: "",
        start_date: "",
        end_date: "",
        remark: "",
        attachment: "",
      },
    ]);
  };

  const handleRemove = (idx: number) => {
    const updated = [...(form.training_history || [])];
    updated.splice(idx, 1);
    onChange("training_history", updated);
  };

  const updateField = (idx: number, field: string, val: string) => {
    const updated = [...(form.training_history || [])];
    updated[idx] = { ...updated[idx], [field]: val };
    onChange("training_history", updated);
  };

  return (
    <div className="pt-6 border-t border-border w-full">
      <div className="flex items-center justify-between mb-2.5">
        <h3 className="text-xs font-black text-primary uppercase tracking-wider">{$ui("Training History Info")}</h3>
        <button
          type="button"
          onClick={handleAdd}
          className="w-7 h-7 rounded-none border border-sky-400 text-sky-600 hover:bg-sky-50 flex items-center justify-center text-base transition-colors cursor-pointer"
          title={$ui("Add Training History")}
        >
          <i className="ri-add-line" />
        </button>
      </div>

      <div className="space-y-4">
            {form.training_history && form.training_history.length > 0 ? (
              form.training_history.map((train, idx) => (
                <HistoryEntry key={idx} title={$ui("Training")} index={idx} onRemove={() => handleRemove(idx)}>
                  <HistoryField label={$ui("Institute")}>
                    <input
                      type="text"
                      value={train.institue}
                      onChange={(e) => updateField(idx, "institue", e.target.value)}
                      placeholder={$ui("Institute / Organization")}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-white text-xs font-medium focus:outline-none focus:border-primary"
                    />
                  </HistoryField>
                  <HistoryField label={$ui("Subject")}>
                    <input
                      type="text"
                      value={train.subject}
                      onChange={(e) => updateField(idx, "subject", e.target.value)}
                      placeholder={$ui("Subject / Course")}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-white text-xs font-medium focus:outline-none focus:border-primary"
                    />
                  </HistoryField>
                  <HistoryField label={$ui("Start Date")}>
                    <DatePickerDMY
                      value={train.start_date}
                      onChange={(iso) => updateField(idx, "start_date", iso)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-white text-xs focus:outline-none focus:border-primary"
                    />
                  </HistoryField>
                  <HistoryField label={$ui("End Date")}>
                    <DatePickerDMY
                      value={train.end_date}
                      onChange={(iso) => updateField(idx, "end_date", iso)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-white text-xs focus:outline-none focus:border-primary"
                    />
                  </HistoryField>
                  <HistoryField label={$ui("Remark")} wide>
                    <textarea rows={2}
                      value={train.remark}
                      onChange={(e) => updateField(idx, "remark", e.target.value)}
                      placeholder={$ui("Remark")}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-white text-xs focus:outline-none focus:border-primary"
                    />
                  </HistoryField>
                  <HistoryField label={$ui("Attachment")} wide>
                    {uploadingIdx === idx ? (
                      <div className="flex items-center gap-1.5 text-blue-600 text-[10px] font-bold py-1">
                        <i className="ri-loader-4-line animate-spin text-sm" />
                        <span>{$ui("Uploading...")}</span>
                      </div>
                    ) : train.attachment ? (
                      <div className="flex items-center justify-between gap-2 p-1.5 rounded-lg bg-blue-50/70 border border-blue-200/80">
                        <a
                          href={train.attachment}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1 text-[10px] font-bold text-primary hover:underline truncate max-w-[140px]"
                        >
                          <i className="ri-file-text-line text-blue-500" />
                          <span className="truncate">{$ui("View")}</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => updateField(idx, "attachment", "")}
                          className="text-muted-foreground hover:text-rose-600 cursor-pointer text-xs"
                        >
                          <i className="ri-close-line" />
                        </button>
                      </div>
                    ) : (
                      <input
                        type="file"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleFileUpload(file, idx);
                        }}
                        className="w-full text-[10px] text-muted-foreground file:mr-2 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-[10px] file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
                      />
                    )}
                  </HistoryField>
                </HistoryEntry>
              ))
            ) : (
              <div className="flex items-center justify-between gap-4 rounded-none border border-dashed border-border bg-muted px-5 py-6 text-sm text-muted-foreground"><span>{$ui("Empty Training Histories")}</span><div>
                  <button
                    type="button"
                    onClick={handleAdd}
                    className="w-5 h-5 mx-auto rounded-none border border-sky-400 text-sky-500 hover:bg-sky-50 flex items-center justify-center text-xs cursor-pointer"
                  >
                    <i className="ri-add-line" />
                  </button>
                </div></div>
            )}
          </div>
    </div>
  );
});
