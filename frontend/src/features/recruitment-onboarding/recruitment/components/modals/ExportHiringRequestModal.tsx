import { CheckIcon } from "@heroicons/react/24/outline";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useRef, memo } from "react";
import type { HiringRequest } from "../../types";
import { exportHiringRequestPdf, type RequisitionPdfOptions, type ExportPdfMode } from "../../exports/exportHiringRequestPdf";
import { toast } from "@/components/Toast";
import { isHrDivisionScope, getOfficialFormLogo, getOpsBuLogo } from "@/services/formLogoService";

interface ExportHiringRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  request: HiringRequest | null;
  mode?: ExportPdfMode;
  defaultMode?: ExportPdfMode;
}

const buLogoCache = new Map<string, string>();

export const ExportHiringRequestModal = memo(function ExportHiringRequestModal({
  isOpen,
  onClose,
  request,
  mode: propMode,
  defaultMode = "full_requisition",
}: ExportHiringRequestModalProps) {
  const $ui = useAppUiText();
  const [mode, setMode] = useState<ExportPdfMode>(propMode || defaultMode);

  useEffect(() => {
    if (propMode) {
      setMode(propMode);
    } else if (defaultMode) {
      setMode(defaultMode);
    }
  }, [propMode, defaultMode, isOpen]);
  const [buLogo, setBuLogo] = useState<string>("");
  const [fileName, setFileName] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [formTitle, setFormTitle] = useState(
    propMode === "job_description" || defaultMode === "job_description"
      ? "JOB DESCRIPTION FORM"
      : "PERSONNEL REQUISITION FORM"
  );

  useEffect(() => {
    setFormTitle(mode === "full_requisition" ? "PERSONNEL REQUISITION FORM" : "JOB DESCRIPTION FORM");
  }, [mode, isOpen]);

  const [businessUnit, setBusinessUnit] = useState("");
  const [division, setDivision] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [directReportsTo, setDirectReportsTo] = useState("");
  const [levelGrade, setLevelGrade] = useState("G1");
  const [typeOfPosition, setTypeOfPosition] = useState("Internship");
  const [preparedDate, setPreparedDate] = useState("");
  const [workingDays, setWorkingDays] = useState("Monday to Saturday Half");
  const [workingTime, setWorkingTime] = useState("8:00 am – 5:00 pm");

  useEffect(() => {
    if (request) {
      const rawBu = request.business_unit || request.branches?.name || "OPS SOLUTIONS CO., LTD";
      const isHrOnly = isHrDivisionScope(rawBu, request.department, request.division);

      const buKey = rawBu.toLowerCase().replace(/[^a-z0-9]/g, "_");
      const cachedLogo = buLogoCache.get(buKey);

      if (cachedLogo) {
        setBuLogo(cachedLogo);
        setFileName("Cached BU Logo");
      } else if (isHrOnly) {
        setBuLogo(getOfficialFormLogo());
        setFileName("UNI Official Logo (HR Division)");
      } else {
        setBuLogo(getOpsBuLogo(rawBu));
        setFileName("Default BU Logo");
      }

      setBusinessUnit(rawBu);
      const deptStr = request.division
        ? `${request.department} · ${request.division}`
        : (request.department || "");
      setDivision(deptStr);
      setJobTitle(request.title || request.position || "");

      const cleanReports = (request.jd_reporting_line || request.hiring_manager_name || "")
        .replace(/^reports\s+to:?\s*/i, "")
        .replace(/^:\s*/, "")
        .trim();
      setDirectReportsTo(cleanReports);
      setLevelGrade(request.employee_level || "G1");
      setTypeOfPosition(
        request.employee_type || request.employment_type || (request.position_type === "replacement" ? "Replacement" : "Full-time")
      );

      const d = request.created_at ? new Date(request.created_at) : new Date();
      setPreparedDate(
        d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })
      );
      setWorkingDays("Monday to Saturday Half");
      setWorkingTime("8:00 am – 5:00 pm");
    }
  }, [request]);

  if (!isOpen || !request) return null;

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast(appUiText("Invalid File"), appUiText("Please select a valid image file (PNG, JPG, SVG, WebP)."), "warning");
      return;
    }

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        const logoData = reader.result;
        setBuLogo(logoData);
        // Keep the uploaded logo available for subsequent exports in this session.
        const rawBu = request.business_unit || request.branches?.name || "OPS SOLUTIONS CO., LTD";
        const buKey = rawBu.toLowerCase().replace(/[^a-z0-9]/g, "_");
        buLogoCache.set(buKey, logoData);
        toast(appUiText("Logo Uploaded"), appUiText("BU logo \"{{value0}}\" uploaded and cached for this session.", { value0: (file.name) }), "success");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = () => {
    setBuLogo("");
    setFileName("");
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (request) {
      const rawBu = request.business_unit || request.branches?.name || "OPS SOLUTIONS CO., LTD";
      const buKey = rawBu.toLowerCase().replace(/[^a-z0-9]/g, "_");
      buLogoCache.delete(buKey);
    }
  };

  const handleExport = () => {
    const finalLogo = buLogo || getOpsBuLogo(businessUnit) || getOfficialFormLogo();

    if (!finalLogo) {
      toast(appUiText("Logo Required"), appUiText("You must upload a Business Unit logo before exporting."), "warning");
      return;
    }

    const opts: RequisitionPdfOptions = {
      mode,
      formTitle: formTitle.trim() || undefined,
      buLogo: finalLogo,
      businessUnit: businessUnit.trim() || request.business_unit || request.branches?.name || "OPS SOLUTIONS CO., LTD",
      division,
      jobTitle,
      directReportsTo,
      levelGrade,
      typeOfPosition,
      preparedDate,
      workingDays,
      workingTime,
      headOfDeptName: request.hiring_manager_name || request.branch_approved_by || undefined,
      hrAdminName: request.hr_admin_approved_by || request.hr_reviewed_by || undefined,
      isHrDivisionContext: false,
    };

    exportHiringRequestPdf(request, opts);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl shadow-2xl border border-border max-w-2xl w-full overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-5 bg-gradient-to-r from-[#172554] via-[#1e3a8a] to-primary text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-lg shadow-inner">
              <i className="ri-file-pdf-2-line text-rose-300" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-white">
                {mode === "full_requisition" ? $ui("Export Personnel Requisition Form") : $ui("Export Job Description Form")}
              </h3>
              <p className="text-xs text-blue-100/80">
                {mode === "full_requisition"
                  ? $ui("Requisition Details + 4-Stage Approval Process")
                  : $ui("Position Specifications & Structured Description")}{" "}{$ui("&middot;")}<strong className="text-amber-300">{$ui("BU Logo Required")}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* Mandatory BU Logo Upload Section */}
          <div
            className={`rounded-2xl border p-4 space-y-3 transition-all ${
              buLogo
                ? "bg-emerald-50/40 border-emerald-300 shadow-xs"
                : "bg-amber-50/50 border-amber-300 ring-2 ring-amber-200/70"
            }`}
          >
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    buLogo ? "bg-emerald-500" : "bg-amber-500 animate-pulse"
                  }`}
                />
                <label className="text-xs font-black text-foreground flex items-center gap-1.5">
                  <i className="ri-image-add-line text-primary" />{$ui("Business Unit (BU) Logo")}<span className="text-rose-600 font-extrabold text-[11px] bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">{$ui("* Required to Export")}</span>
                </label>
              </div>

              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml,image/webp"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3.5 py-1.5 text-xs font-bold text-primary-foreground bg-primary hover:bg-[#1B2B5A] rounded-xl shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <i className="ri-upload-2-line text-xs" />
                  {buLogo ? $ui("Change Logo") : $ui("Upload BU Logo")}
                </button>

                {buLogo && (
                  <button
                    type="button"
                    onClick={handleRemoveLogo}
                    className="px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                  >{$ui("Remove")}</button>
                )}
              </div>
            </div>

            {/* Logo Preview or Upload Prompt */}
            {buLogo ? (
              <div className="space-y-1.5">
                <div className="h-32 bg-white rounded-xl border border-emerald-200 p-4 flex items-center justify-between overflow-hidden shadow-2xs gap-4">
                  <img
                    src={buLogo}
                    alt={$ui("Uploaded BU Logo Preview")}
                    className="max-h-full max-w-[320px] object-contain object-left"
                  />
                  <div className="text-right shrink-0 max-w-[320px]">
                    <span className="text-sm font-black tracking-wide text-primary uppercase block truncate" title={$ui(formTitle)}>
                      {formTitle || (mode === "full_requisition" ? $ui("Personnel Requisition Form") : $ui("Job Description Form"))}
                    </span>
                    <span className="text-[10px] text-muted-foreground font-medium">{$ui("Header Title Preview")}</span>
                  </div>
                </div>
                <div className="flex items-center justify-between text-[11px] text-emerald-700 font-semibold px-1">
                  <span className="inline-flex items-center gap-1"><CheckIcon className="size-4 shrink-0" aria-hidden="true" />{$ui("Logo & Title on same line:")}{" "}{fileName || $ui("image.png")}</span>
                  <span className="text-muted-foreground">{$ui("Header Preview")}</span>
                </div>
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="h-28 bg-white/90 rounded-xl border-2 border-dashed border-amber-300 p-4 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-amber-50/60 transition-colors group"
              >
                <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center mb-1.5 group-hover:scale-105 transition-transform">
                  <i className="ri-upload-cloud-2-line text-xl text-amber-700" />
                </div>
                <p className="text-xs font-bold text-amber-900">{$ui("Click to upload the Business Unit logo")}</p>
                <p className="text-[11px] text-amber-700/80 mt-0.5">{$ui("You must include the logo before exporting. Supports PNG, JPG, SVG, WebP.")}</p>
              </div>
            )}
          </div>

          {/* Position Info Fields */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{$ui("Form Header & Placement Details")}</h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-foreground mb-1 flex items-center justify-between">
                  <span>{$ui("Document Header Title:")}</span>
                  <span className="text-[11px] text-sky-600 font-normal">{$ui("Editable title printed on PDF")}</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder={$ui("e.g. PERSONNEL REQUISITION FORM")}
                    className="w-full px-3 py-2 pr-9 text-xs font-bold text-primary border border-border rounded-xl bg-muted focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                  <i className="ri-edit-line absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">{$ui("Business Unit:")}</label>
                <input
                  type="text"
                  value={businessUnit}
                  onChange={(e) => setBusinessUnit(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-border rounded-xl bg-muted focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">{$ui("Division / Dept:")}</label>
                <input
                  type="text"
                  value={division}
                  onChange={(e) => setDivision(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-border rounded-xl bg-muted focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">{$ui("Job Title:")}</label>
                <input
                  type="text"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-border rounded-xl bg-muted focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">{$ui("Direct Reports To:")}</label>
                <input
                  type="text"
                  value={directReportsTo}
                  onChange={(e) => setDirectReportsTo(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-border rounded-xl bg-muted focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">{$ui("Level / Grade:")}</label>
                <input
                  type="text"
                  value={levelGrade}
                  onChange={(e) => setLevelGrade(e.target.value)}
                  placeholder="e.g. G1"
                  className="w-full px-3 py-2 text-xs border border-border rounded-xl bg-muted focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">{$ui("Type of Position:")}</label>
                <input
                  type="text"
                  value={typeOfPosition}
                  onChange={(e) => setTypeOfPosition(e.target.value)}
                  placeholder={$ui("e.g. Internship, Full-time")}
                  className="w-full px-3 py-2 text-xs border border-border rounded-xl bg-muted focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">{$ui("Prepared Date:")}</label>
                <input
                  type="text"
                  value={preparedDate}
                  onChange={(e) => setPreparedDate(e.target.value)}
                  placeholder={$ui("e.g. 30 June 2026")}
                  className="w-full px-3 py-2 text-xs border border-border rounded-xl bg-muted focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">{$ui("Working Days:")}</label>
                <input
                  type="text"
                  value={workingDays}
                  onChange={(e) => setWorkingDays(e.target.value)}
                  placeholder={$ui("e.g. Monday to Saturday Half")}
                  className="w-full px-3 py-2 text-xs border border-border rounded-xl bg-muted focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-foreground mb-1">{$ui("Working Time:")}</label>
                <input
                  type="text"
                  value={workingTime}
                  onChange={(e) => setWorkingTime(e.target.value)}
                  placeholder={$ui("e.g. 8:00 am – 5:00 pm")}
                  className="w-full px-3 py-2 text-xs border border-border rounded-xl bg-muted focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-muted border-t border-border flex items-center justify-between gap-3">
          <div className="text-[11px]">
            {!buLogo ? (
              <span className="text-amber-700 font-bold flex items-center gap-1">
                <i className="ri-error-warning-line text-amber-600" />{$ui("Upload a BU logo above to enable export")}</span>
            ) : (
              <span className="text-emerald-700 font-bold flex items-center gap-1">
                <i className="ri-checkbox-circle-line text-emerald-600" />{$ui("Ready to generate PDF")}</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-foreground hover:text-foreground hover:bg-accent rounded-xl transition-colors cursor-pointer"
            >{$ui("Cancel")}</button>
            <button
              type="button"
              onClick={handleExport}
              disabled={!buLogo}
              title={!buLogo ? $ui("Please upload a BU logo before exporting") : $ui("Export & Print PDF")}
              className={`px-5 py-2.5 text-xs font-extrabold rounded-xl shadow-md transition-all flex items-center gap-2 ${
                buLogo
                  ? "bg-primary hover:bg-[#1B2B5A] text-primary-foreground hover:shadow-lg cursor-pointer"
                  : "bg-muted text-muted-foreground cursor-not-allowed border border-input"
              }`}
            >
              <i className="ri-printer-line text-sm" />
              <span>{$ui("Generate & Print PDF")}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});
