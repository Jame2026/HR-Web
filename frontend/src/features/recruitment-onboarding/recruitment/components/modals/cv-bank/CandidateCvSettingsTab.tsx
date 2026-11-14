import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { CvIngestionSettings } from "./useCandidateCvBank";

interface CandidateCvSettingsTabProps {
  settings: CvIngestionSettings;
  setSettings: React.Dispatch<React.SetStateAction<CvIngestionSettings>>;
  onSave: () => void;
}

export const CandidateCvSettingsTab = memo(function CandidateCvSettingsTab({
  settings,
  setSettings,
  onSave,
}: CandidateCvSettingsTabProps) {
  const $ui = useAppUiText();
  return (
    <div className="flex-1 overflow-y-auto p-6 bg-muted space-y-5">
      {/* OCR & AI Parsing Settings */}
      <div className="bg-white p-5 rounded-2xl border border-border shadow-2xs space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-border">
          <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center text-base">
            <i className="ri-cpu-line" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-foreground">{$ui("CV Ingestion & OCR Engine Rules")}</h3>
            <p className="text-[11px] text-muted-foreground">{$ui("Automated candidate resume parsing and text extraction rules")}</p>
          </div>
        </div>

        <div className="space-y-3">
          <label className="flex items-center justify-between p-3 bg-muted hover:bg-blue-50/50 rounded-xl border border-border cursor-pointer transition-colors">
            <div>
              <p className="text-xs font-bold text-foreground">{$ui("Auto-Extract Candidate Details")}</p>
              <p className="text-[11px] text-muted-foreground">{$ui("Populate candidate name, phone, education, and skills upon CV upload")}</p>
            </div>
            <input
              type="checkbox"
              checked={settings.autoParseCv}
              onChange={(e) => setSettings({ ...settings, autoParseCv: e.target.checked })}
              className="w-4 h-4 text-blue-600 rounded border-input focus:ring-blue-500 cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between p-3 bg-muted hover:bg-blue-50/50 rounded-xl border border-border cursor-pointer transition-colors">
            <div>
              <p className="text-xs font-bold text-foreground">{$ui("OCR Fallback for Scanned PDFs / Photos")}</p>
              <p className="text-[11px] text-muted-foreground">{$ui("Run optical character recognition engine when digital text is empty")}</p>
            </div>
            <input
              type="checkbox"
              checked={settings.ocrFallback}
              onChange={(e) => setSettings({ ...settings, ocrFallback: e.target.checked })}
              className="w-4 h-4 text-blue-600 rounded border-input focus:ring-blue-500 cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between p-3 bg-muted hover:bg-blue-50/50 rounded-xl border border-border cursor-pointer transition-colors">
            <div>
              <p className="text-xs font-bold text-foreground">{$ui("Duplicate Candidate Detection")}</p>
              <p className="text-[11px] text-muted-foreground">{$ui("Warn when uploaded CV matches an existing applicant in the system")}</p>
            </div>
            <input
              type="checkbox"
              checked={settings.duplicateDetection}
              onChange={(e) => setSettings({ ...settings, duplicateDetection: e.target.checked })}
              className="w-4 h-4 text-blue-600 rounded border-input focus:ring-blue-500 cursor-pointer"
            />
          </label>
        </div>
      </div>

      {/* Storage and Constraints */}
      <div className="bg-white p-5 rounded-2xl border border-border shadow-2xs space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-border">
          <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-base">
            <i className="ri-hard-drive-2-line" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-foreground">{$ui("Storage & File Constraints")}</h3>
            <p className="text-[11px] text-muted-foreground">{$ui("AWS S3 storage limits and file security")}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="font-bold text-foreground block mb-1">{$ui("Max Upload Size (MB)")}</label>
            <input
              type="number"
              min={1}
              max={50}
              value={settings.maxFileSizeMb}
              onChange={(e) => setSettings({ ...settings, maxFileSizeMb: Number(e.target.value) })}
              className="w-full px-3 py-2 bg-muted border border-border rounded-xl font-bold text-foreground focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="font-bold text-foreground block mb-1">{$ui("Storage Status")}</label>
            <div className="px-3 py-2 bg-emerald-50 text-emerald-800 rounded-xl font-bold border border-emerald-200 flex items-center gap-1.5">
              <i className="ri-checkbox-circle-fill text-emerald-600" />
              <span>{$ui("AWS S3 Active")}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={onSave}
          className="px-5 py-2.5 bg-primary hover:bg-primary text-primary-foreground text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer"
        >{$ui("Save Ingestion Rules")}</button>
      </div>
    </div>
  );
});
