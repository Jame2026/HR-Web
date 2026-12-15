import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { memo, useState, useEffect, useCallback } from "react";
import type { Employee } from "../../types";
import { REQUIRED_DOCUMENT_SLOTS, findSlotDocument } from "@/features/recruitment-onboarding";
import { DOCUMENT_STATUS_CONFIG, getDocumentVerificationStatus } from "@/features/recruitment-onboarding";
import { api } from "@/shared/lib/apiClient";
import { uploadFileToS3 } from "@/lib/s3-storage";
import { toast } from "@/components/Toast";
import { updateEmployee } from "@/features/employees-hr/employees/services/employeeService";

interface EmployeeDocumentsCardProps {
  employee: Employee;
}

export const EmployeeDocumentsCard = memo(function EmployeeDocumentsCard({
  employee,
}: EmployeeDocumentsCardProps) {
  const $ui = useAppUiText();
  const [documents, setDocuments] = useState<any[]>(employee.documents || []);
  const [loading, setLoading] = useState(false);
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);

  useEffect(() => {
    const combined = Array.isArray(employee.documents) ? [...employee.documents] : [];

    if (Array.isArray(employee.personal_attachments)) {
      employee.personal_attachments.forEach((att: any) => {
        if (typeof att === "string" && att) {
          combined.push({
            name: "Hiring Setup Document",
            url: att,
            uploaded_at: new Date().toISOString(),
            verification_status: "verified",
          });
        } else if (att && att.url) {
          combined.push({
            name: att.name || "Hiring Setup Document",
            url: att.url,
            size: att.size,
            type: att.type,
            uploaded_at: att.uploaded_at || new Date().toISOString(),
            verification_status: "verified",
          });
        }
      });
    }

    if (combined.length > 0) {
      setDocuments(combined);
      return;
    }

    const loadCandidateDocs = async () => {
      setLoading(true);
      try {
        if (!employee.candidate_id && !employee.email) return;
        const params = new URLSearchParams(employee.candidate_id ? { candidateId: employee.candidate_id } : { email: employee.email! });
        const data = await api.get<any[]>(`/recruitment/candidates/documents/for-employee?${params}`);
        if (Array.isArray(data)) setDocuments(data);
      } catch (err) {
        console.error("Failed to load employee documents:", err);
      } finally {
        setLoading(false);
      }
    };
    loadCandidateDocs();
  }, [employee.candidate_id, employee.email, employee.documents, employee.personal_attachments]);

  const handleUpload = useCallback(
    async (slotKey: string, slotTitle: string, file: File) => {
      setUploadingSlot(slotKey);
      try {
        const s3Item = await uploadFileToS3(file, { purpose: "employee-profile", ownerId: employee.id });

        const newDoc = {
          name: `${slotTitle} (${file.name})`,
          url: s3Item.url,
          size: s3Item.size,
          type: s3Item.type || file.type || "application/pdf",
          uploaded_at: new Date().toISOString(),
          doc_slot_key: slotKey,
          verification_status: "uploaded",
        };

        const updated = [...documents.filter((d) => d.doc_slot_key !== slotKey), newDoc];
        setDocuments(updated);
        await updateEmployee(employee.id, { documents: updated });
        toast(appUiText("Document Saved"), appUiText("{{value0}} uploaded to AWS S3.", { value0: (slotTitle) }), "success");
      } catch (err: any) {
        toast(appUiText("Upload Failed"), err.message || appUiText("Could not upload document"), "error");
      } finally {
        setUploadingSlot(null);
      }
    },
    [documents, employee.id]
  );

  return (
    <div className="bg-white rounded-2xl border border-border p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-primary">
            <i className="ri-folder-user-line text-lg" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#1A1A1A]">{$ui("Employee Documents & Compliance")}</h2>
            <p className="text-[12px] text-muted-foreground">{$ui("10.1 Required identification, certificates, and compliance records")}</p>
          </div>
        </div>
        <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100">
          {documents.length}{$ui("Records")}</span>
      </div>

      {loading ? (
        <div className="py-8 text-center text-muted-foreground text-xs">{$ui("Loading employee documents...")}</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {REQUIRED_DOCUMENT_SLOTS.map((slot) => {
            const doc = findSlotDocument(slot.key, documents);
            const isBusy = uploadingSlot === slot.key;
            const status = getDocumentVerificationStatus(doc);
            const statusMeta = DOCUMENT_STATUS_CONFIG[status];

            return (
              <div
                key={slot.key}
                className={`p-3 rounded-xl border flex items-center justify-between transition-all ${
                  doc ? "bg-[#FAFBFD] border-border" : "bg-white border-dashed border-border"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${doc ? "bg-emerald-50 text-emerald-600" : "bg-muted text-muted-foreground"}`}>
                    <i className={doc ? "ri-checkbox-circle-fill text-sm" : slot.icon} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-[12px] font-semibold text-foreground truncate">{slot.title}</p>
                      <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded border ${statusMeta.badgeBg}`}>
                        {$ui(statusMeta.label)}
                      </span>
                    </div>
                    <p className="text-[10px] text-muted-foreground truncate">
                      {status === "rejected" && doc?.rejection_reason ? $ui("Rejected: {{value0}}", { value0: (doc.rejection_reason) }) : doc ? doc.name : slot.required ? $ui("Required") : $ui("Optional")}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 ml-2">
                  {doc && (
                    <a href={doc.url} target="_blank" rel="noopener noreferrer" className="p-1.5 text-muted-foreground hover:text-primary hover:bg-accent rounded-md" title={$ui("View")}>
                      <i className="ri-external-link-line text-xs" />
                    </a>
                  )}
                  <label className={`p-1.5 rounded-md text-xs cursor-pointer ${doc ? "text-muted-foreground hover:text-foreground hover:bg-accent" : "text-primary bg-blue-50 hover:bg-blue-100 font-medium px-2 py-1"}`}>
                    {isBusy ? <i className="ri-loader-4-line animate-spin" /> : doc ? <i className="ri-upload-2-line" title={$ui("Replace file")} /> : <span>{$ui("Upload")}</span>}
                    <input
                      type="file"
                      className="hidden"
                      accept={slot.accept}
                      disabled={isBusy}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleUpload(slot.key, slot.title, file);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});
