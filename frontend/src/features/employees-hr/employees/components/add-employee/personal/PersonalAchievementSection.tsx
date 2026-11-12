import { memo, useState } from "react";
import { uploadFileToS3 } from "@/lib/s3-storage";
import { toast } from "@/components/Toast";
import type { PersonalSectionProps } from "./types";
import type { EmployeeAchievementItem } from "../../../types";
import { PersonalAchievementRow } from "./PersonalAchievementRow";

export const PersonalAchievementSection = memo(function PersonalAchievementSection({
  form,
  onChange,
}: PersonalSectionProps) {
  const [uploadingIdx, setUploadingIdx] = useState<number | null>(null);

  const handleFileUpload = async (file: File, idx: number) => {
    setUploadingIdx(idx);
    try {
      const s3Item = await uploadFileToS3(file, "employees/achievements");
      const updated = [...(form.achievement_history || [])];
      updated[idx] = { ...updated[idx], attachment: s3Item.url };
      onChange("achievement_history", updated);
      toast("Stored on AWS S3", `Saved ${file.name} to AWS S3.`, "success");
    } catch (err) {
      console.error("Achievement doc S3 upload error:", err);
      toast("Upload Failed", "Could not upload document to AWS S3", "error");
    } finally {
      setUploadingIdx(null);
    }
  };

  const handleUpdateField = (
    idx: number,
    field: keyof EmployeeAchievementItem,
    val: string
  ) => {
    const updated = [...(form.achievement_history || [])];
    updated[idx] = { ...updated[idx], [field]: val };
    onChange("achievement_history", updated);
  };

  const handleAdd = () => {
    const current = form.achievement_history || [];
    onChange("achievement_history", [
      ...current,
      {
        title: "",
        year_awarded: new Date().getFullYear().toString(),
        country: "Cambodia",
        program_name: "",
        organizer_name: "",
        remark: "",
        attachment: "",
      },
    ]);
  };

  const handleRemove = (idx: number) => {
    const updated = [...(form.achievement_history || [])];
    updated.splice(idx, 1);
    onChange("achievement_history", updated);
  };

  return (
    <div className="pt-6 border-t border-slate-200 w-full">
      <div className="flex items-center justify-between mb-2.5">
        <div>
          <h3 className="text-xs font-black text-[#253C7D] uppercase tracking-wider">
            Achievement &amp; System Recognition Info
          </h3>
          <p className="text-[11px] text-slate-400 font-medium">
            Record honors, awards, websites, web apps, or systems created
          </p>
        </div>
        <button
          type="button"
          onClick={handleAdd}
          className="w-7 h-7 rounded-none border border-sky-400 text-sky-600 hover:bg-sky-50 flex items-center justify-center text-base transition-colors cursor-pointer"
          title="Add Achievement"
        >
          <i className="ri-add-line" />
        </button>
      </div>

      <div className="space-y-4">
            {form.achievement_history && form.achievement_history.length > 0 ? (
              form.achievement_history.map((ach, idx) => (
                <PersonalAchievementRow
                  key={idx}
                  ach={ach}
                  idx={idx}
                  uploading={uploadingIdx === idx}
                  onUpdateField={handleUpdateField}
                  onRemove={handleRemove}
                  onUploadFile={handleFileUpload}
                />
              ))
            ) : (
              <div className="flex items-center justify-between gap-4 rounded-none border border-dashed border-slate-200 bg-slate-50 px-5 py-6 text-sm text-slate-400"><span>
                  Empty Employee Achievements
                </span><div>
                  <button
                    type="button"
                    onClick={handleAdd}
                    className="w-5 h-5 mx-auto rounded-none border border-sky-400 text-sky-500 hover:bg-sky-50 flex items-center justify-center text-xs cursor-pointer"
                    title="Add Achievement"
                  >
                    <i className="ri-add-line" />
                  </button>
                </div></div>
            )}
          </div>
    </div>
  );
});
