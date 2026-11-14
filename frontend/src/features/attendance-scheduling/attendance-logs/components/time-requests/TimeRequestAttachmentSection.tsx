import { useRef } from "react";

interface Props { formId: string; selectedFile: File | null; setSelectedFile: (file: File | null) => void }

export function TimeRequestAttachmentSection({ formId, selectedFile, setSelectedFile }: Readonly<Props>) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  return (
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-[#0077b6] dark:text-sky-400 uppercase tracking-wider">
              ATTACHMENT INFO
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
              <label htmlFor={`${formId}-attachment`} className="text-xs font-semibold text-gray-700 dark:text-slate-300">
                Attachment
              </label>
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
                  <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs">
                    <div className="flex items-center gap-2 text-gray-800 dark:text-slate-200 font-medium truncate">
                      <i className="ri-file-text-line text-[#253C7D] text-base" />
                      <span className="truncate">{selectedFile.name}</span>
                      <span className="text-[10px] text-gray-400">
                        ({(selectedFile.size / 1024).toFixed(1)} KB)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedFile(null)}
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
                    className="border-2 border-dashed border-gray-200 dark:border-slate-700 hover:border-[#0077b6] dark:hover:border-sky-500 rounded-xl p-5 text-center cursor-pointer transition-colors bg-gray-50/50 dark:bg-slate-800/40"
                  >
                    <p className="text-xs text-gray-500 dark:text-slate-400 flex items-center justify-center gap-1.5">
                      <i className="ri-upload-cloud-line text-base text-gray-400" />
                      <span>Drop file here or <button type="button" onClick={() => fileInputRef.current?.click()} className="font-bold text-[#0077b6] dark:text-sky-400 underline">Browse</button></span>
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

  );
}
