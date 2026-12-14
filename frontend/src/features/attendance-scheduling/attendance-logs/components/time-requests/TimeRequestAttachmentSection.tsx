import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useRef } from "react";

interface Props { formId: string; selectedFile: File | null; setSelectedFile: (file: File | null) => void }

/**
 * Select an attachment by browsing or dropping a file; upload happens on submission.
 */
export function TimeRequestAttachmentSection({ formId, selectedFile, setSelectedFile }: Readonly<Props>) {
  const $ui = useAppUiText();
  const fileInputRef = useRef<HTMLInputElement>(null);
  return (
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-[#0077b6] dark:text-sky-400 uppercase tracking-wider">{$ui("ATTACHMENT INFO")}</h2>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
              <label htmlFor={`${formId}-attachment`} className="text-xs font-semibold text-foreground">{$ui("Attachment")}{" "}<span className="text-rose-500">*</span></label>
              <div className="sm:col-span-3">
                <input
                  id={`${formId}-attachment`}
                  type="file"
                  ref={fileInputRef}
                  onChange={(e) => {
                    if (e.target.files?.[0]) {
                      setSelectedFile(e.target.files[0]);
                    }
                  }}
                  className="hidden"
                />

                {selectedFile ? (
                  <div className="flex items-center justify-between p-3 bg-muted border border-border rounded-xl text-xs">
                    <div className="flex items-center gap-2 text-foreground font-medium truncate">
                      <i className="ri-file-text-line text-primary text-base" />
                      <span className="truncate">{selectedFile.name}</span>
                      <span className="text-[10px] text-muted-foreground">
                        ({$ui((selectedFile.size / 1024).toFixed(1))}{$ui("KB)")}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (fileInputRef.current) fileInputRef.current.value = "";
                        setSelectedFile(null);
                      }}
                      className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                    >
                      <i className="ri-close-line text-sm" />
                    </button>
                  </div>
                ) : (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onDragEnter={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (e.dataTransfer.files?.[0]) {
                        setSelectedFile(e.dataTransfer.files[0]);
                      }
                    }}
                    className="border-2 border-dashed border-border hover:border-[#0077b6] dark:hover:border-sky-500 rounded-xl p-5 text-center cursor-pointer transition-colors bg-muted"
                  >
                    <p className="text-xs text-muted-foreground flex items-center justify-center gap-1.5">
                      <i className="ri-upload-cloud-line text-base text-muted-foreground" />
                      <span>{$ui("Drop file here or")}{" "}<button type="button" onClick={() => fileInputRef.current?.click()} className="font-bold text-[#0077b6] dark:text-sky-400 underline">{$ui("Browse")}</button></span>
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

  );
}
