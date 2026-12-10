import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { memo, useState, useRef } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";

interface ImportHiringInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export interface ParsedHiringRow {
  rowNumber: number;
  id?: string;
  fullName: string;
  khName?: string;
  gender?: string;
  codeBu?: string;
  buFullName?: string;
  handleBu?: string;
  division?: string;
  department?: string;
  position?: string;
  workingHour?: string;
  totalWorkingDays?: string;
  employmentType?: string;
  startDate?: string;
  workingLocation?: string;
  nationalId?: string;
  dob?: string;
  currentAddress?: string;
  basicSalary?: number | null;
  taxMethod?: string;
  allowance?: string;
  lineManager?: string;
  contractType?: string;
  fdcEndDate?: string;
  site?: string;
  bankAccount?: string;
  nssf?: string;
  email?: string;
  phone?: string;
  emergencyContactName?: string;
  emergencyPhoneNumber?: string;
  status?: string;
  maritalStatus?: string;
  isValid: boolean;
  errors: string[];
}

const TEMPLATE_HEADERS = [
  "ID",
  "Full Name",
  "KH Name",
  "Gender",
  "Code BU",
  "BU Full Name",
  "Handle BU",
  "Division",
  "Department",
  "Position",
  "Working Hour",
  "Total Working day",
  "Full Time/Part Time",
  "Start Date",
  "Working Location",
  "National ID",
  "Date of Birth",
  "Current Address",
  "Basic Salary",
  "Tax Method",
  "Allowance",
  "Line Manager",
  "Type of Contract",
  "Date End of FDC",
  "Site",
  "Bank Account",
  "NSSF",
  "Email",
  "Phone Number",
  "Emergency Contact Name",
  "Emergency Phone Number",
  "Status(probation, intern)",
  "Marital Status",
];

export const ImportHiringInfoModal = memo(function ImportHiringInfoModal({
  isOpen,
  onClose,
  onSuccess,
}: Readonly<ImportHiringInfoModalProps>) {
  const $ui = useAppUiText();
  const [file, setFile] = useState<File | null>(null);
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [alsoAddToEmployees, setAlsoAddToEmployees] = useState(true);
  const [parsedRows, setParsedRows] = useState<ParsedHiringRow[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function dropZoneClass(isDragging: boolean, hasFile: boolean): string {
    if (isDragging) return "border-primary bg-indigo-50/40 scale-[0.99]";
    if (hasFile) return "border-emerald-300 bg-emerald-50/20";
    return "border-border hover:border-input bg-muted hover:bg-accent";
  }

  if (!isOpen) return null;

  const downloadTemplate = async () => {
    try {
      const XLSX = await import("xlsx");
      const ws = XLSX.utils.aoa_to_sheet([TEMPLATE_HEADERS]);
      ws["!cols"] = TEMPLATE_HEADERS.map((h) => ({ wch: Math.max(h.length + 4, 16) }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Hiring Template");
      XLSX.writeFile(wb, "hiring_information_template.xlsx");
      toast(appUiText("Template Ready"), appUiText("Downloaded official 33-column Hiring Information template"), "success");
    } catch (e) {
      console.error(e);
      toast(appUiText("Download Failed"), appUiText("Could not generate Excel template"), "error");
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) void parseFile(selected);
  };

  const parseFile = async (f: File) => {
    setFile(f);
    setParsing(true);
    try {
      const XLSX = await import("xlsx");
      const buffer = await f.arrayBuffer();
      const wb = await XLSX.read(buffer);
      const firstSheetName = wb.SheetNames[0];
      const worksheet = wb.Sheets[firstSheetName];
      const rawData: any[] = XLSX.utils.sheet_to_json(worksheet);

      if (rawData.length === 0) {
        toast(appUiText("Empty File"), appUiText("The uploaded sheet has no rows of data"), "error");
        setParsedRows([]);
        return;
      }

      const rows: ParsedHiringRow[] = rawData.map((row, idx) => {
        const errors: string[] = [];

        // Flexible key matching (case-insensitive and trimmed)
        const getVal = (possibleKeys: string[]): string => {
          for (const pk of possibleKeys) {
            for (const rk of Object.keys(row)) {
              if (rk.trim().toLowerCase() === pk.trim().toLowerCase()) {
                return String(row[rk] ?? "").trim();
              }
            }
          }
          return "";
        };

        const fullName = getVal(["Full Name", "Name", "fullname", "Candidate Name"]);
        const email = getVal(["Email", "Email Address", "mail"]);
        const phone = getVal(["Phone Number", "Phone", "Mobile", "Contact"]);

        if (!fullName) errors.push("Missing Full Name");
        if (!email && !phone) errors.push("Requires Email or Phone");

        const basicSalaryRaw = getVal(["Basic Salary", "Salary", "base_salary"]);
        const basicSalary = basicSalaryRaw ? Number(basicSalaryRaw.replace(/[^0-9.]/g, "")) : null;

        const parseDate = (dStr: string): string | undefined => {
          if (!dStr) return undefined;
          const d = new Date(dStr);
          if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
          return undefined;
        };

        return {
          rowNumber: idx + 2,
          id: getVal(["ID", "Candidate ID", "candidate_code"]),
          fullName,
          khName: getVal(["KH Name", "Khmer Name", "kh_name"]),
          gender: getVal(["Gender", "Sex"]),
          codeBu: getVal(["Code BU", "BU Code", "code_bu"]),
          buFullName: getVal(["BU Full Name", "Business Unit", "BU Name", "bu_full_name"]),
          handleBu: getVal(["Handle BU", "handle_bu"]),
          division: getVal(["Division", "division_name"]),
          department: getVal(["Department", "dept"]),
          position: getVal(["Position", "Job Title", "Role", "position_name"]),
          workingHour: getVal(["Working Hour", "Working Time", "working_hour"]),
          totalWorkingDays: getVal(["Total Working day", "Working Days", "total_working_days"]),
          employmentType: getVal(["Full Time/Part Time", "Employment Type", "type"]),
          startDate: parseDate(getVal(["Start Date", "Joining Date", "join_date"])),
          workingLocation: getVal(["Working Location", "Location", "Branch"]),
          nationalId: getVal(["National ID", "ID Card", "national_id"]),
          dob: parseDate(getVal(["Date of Birth", "DOB", "birth_date"])),
          currentAddress: getVal(["Current Address", "Address", "address"]),
          basicSalary: Number.isNaN(Number(basicSalary)) ? null : basicSalary,
          taxMethod: getVal(["Tax Method", "tax_method"]),
          allowance: getVal(["Allowance", "Allowances"]),
          lineManager: getVal(["Line Manager", "Manager", "Reporting To"]),
          contractType: getVal(["Type of Contract", "Contract Type", "contract"]),
          fdcEndDate: parseDate(getVal(["Date End of FDC", "FDC End Date", "Contract End Date"])),
          site: getVal(["Site", "Project Site", "Workplace Site"]),
          bankAccount: getVal(["Bank Account", "Bank Details", "bank_account"]),
          nssf: getVal(["NSSF", "NSSF Number", "nssf_number"]),
          email,
          phone,
          emergencyContactName: getVal(["Emergency Contact Name", "Emergency Contact"]),
          emergencyPhoneNumber: getVal(["Emergency Phone Number", "Emergency Phone"]),
          status: getVal(["Status(probation, intern)", "Status", "Hiring Status"]),
          maritalStatus: getVal(["Marital Status", "marital_status"]),
          isValid: errors.length === 0,
          errors,
        };
      });

      setParsedRows(rows);
      toast(appUiText("File Loaded"), appUiText("Parsed {{value0}} rows ({{value1}} valid)", { value0: (rows.length), value1: (rows.filter((r) => r.isValid).length) }), "success");
    } catch (err) {
      console.error(err);
      toast(appUiText("Parse Error"), appUiText("Failed to parse file. Please verify it is a valid Excel or CSV sheet."), "error");
    } finally {
      setParsing(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) void parseFile(dropped);
  };

  const handleCommitImport = async () => {
    const validRows = parsedRows.filter((r) => r.isValid);
    if (validRows.length === 0) {
      toast(appUiText("No Valid Rows"), appUiText("None of the rows passed validation."), "error");
      return;
    }

    setImporting(true);
    try {
      // 1. Get current maximum candidate sequence to issue clean CAN-2026-XXXX codes
      const seq = Date.now() % 100000000;

      // Fetch branches for matching
      const branchList = await api.get<any[]>("/reference/branches");
      const defaultBranchId = branchList?.[0]?.id || null;

      // 2. Prepare candidate insert batch
      const inserts = validRows.map((r, i) => {
        const generatedCode = r.id?.startsWith("CAN-") ? r.id : `CAN-2026-${String(seq + i).padStart(6, "0")}`;
        return {
          candidate_code: generatedCode,
          full_name: r.fullName,
          kh_name: r.khName || null,
          gender: r.gender || null,
          code_bu: r.codeBu || null,
          bu_full_name: r.buFullName || null,
          handle_bu: r.handleBu || null,
          division: r.division || null,
          department: r.department || null,
          position: r.position || null,
          working_hour: r.workingHour || null,
          total_working_days: r.totalWorkingDays || null,
          employment_type: r.employmentType || "Full-time",
          start_date: r.startDate || null,
          working_location: r.workingLocation || null,
          national_id_number: r.nationalId || null,
          date_of_birth: r.dob || null,
          current_address: r.currentAddress || null,
          basic_salary: r.basicSalary || null,
          expected_salary: r.basicSalary || null,
          tax_method: r.taxMethod || null,
          allowance: r.allowance || null,
          line_manager: r.lineManager || null,
          contract_type: r.contractType || null,
          fdc_end_date: r.fdcEndDate || null,
          site: r.site || null,
          bank_account_number: r.bankAccount || null,
          nssf_number: r.nssf || null,
          email: r.email || `candidate_${Date.now()}_${i}@internal.hr`,
          phone: r.phone || "",
          emergency_contact_name: r.emergencyContactName || null,
          emergency_phone_number: r.emergencyPhoneNumber || null,
          hiring_status: r.status || "Probation",
          marital_status: r.maritalStatus || null,
          stage: "applied",
          source: "Hiring Import",
          applied_at: new Date().toISOString(),
          notes: `Imported via Hiring Information Master Roster on ${new Date().toLocaleDateString()}`,
          hiring_info: {
            imported_at: new Date().toISOString(),
            raw_row_number: r.rowNumber,
            site: r.site,
            code_bu: r.codeBu,
            handle_bu: r.handleBu,
            tax_method: r.taxMethod,
          },
        };
      });

      // Insert candidates and retrieve inserted records
      const insertedCandidates = await api.post<any[]>("/recruitment/candidates/import", { candidates: inserts });

      // 3. If alsoAddToEmployees is checked, register in employees table
      if (alsoAddToEmployees) {
        const empInserts = validRows.map((r, i) => {
          const nameParts = r.fullName.trim().split(/\s+/);
          const matchedBranch = branchList?.find((b) =>
            (r.site && b.name.toLowerCase().includes(r.site.toLowerCase())) ||
            (r.workingLocation && b.name.toLowerCase().includes(r.workingLocation.toLowerCase())) ||
            (r.buFullName && b.name.toLowerCase().includes(r.buFullName.toLowerCase()))
          );
          const branchId = matchedBranch ? matchedBranch.id : defaultBranchId;
          const matchingCand = insertedCandidates?.find((c) => c.email === r.email || c.full_name === r.fullName);

          return {
            first_name: nameParts[0] || r.fullName,
            last_name: nameParts.slice(1).join(" ") || "-",
            email: r.email || `emp_${Date.now()}_${i}@internal.hr`,
            phone: r.phone || null,
            role: r.position || "Staff",
            department: r.department || "General",
            branch_id: branchId,
            status: r.status?.toLowerCase() === "intern" ? "intern" : "active",
            join_date: r.startDate || new Date().toISOString().slice(0, 10),
            candidate_id: matchingCand?.id || null,
            candidate_code: matchingCand?.candidate_code || r.id || null,

            // 33 Standardized Fields
            kh_name: r.khName || null,
            gender: r.gender || null,
            code_bu: r.codeBu || null,
            bu_full_name: r.buFullName || null,
            handle_bu: r.handleBu || null,
            division: r.division || null,
            position: r.position || null,
            working_hour: r.workingHour || null,
            total_working_days: r.totalWorkingDays || null,
            employment_type: r.employmentType || "Full-time",
            start_date: r.startDate || null,
            working_location: r.workingLocation || null,
            national_id_number: r.nationalId || null,
            date_of_birth: r.dob || null,
            current_address: r.currentAddress || null,
            basic_salary: r.basicSalary || null,
            tax_method: r.taxMethod || null,
            allowance: r.allowance || null,
            line_manager: r.lineManager || null,
            contract_type: r.contractType || null,
            fdc_end_date: r.fdcEndDate || null,
            site: r.site || null,
            bank_account_number: r.bankAccount || null,
            nssf_number: r.nssf || null,
            emergency_contact_name: r.emergencyContactName || null,
            emergency_phone_number: r.emergencyPhoneNumber || null,
            hiring_status: r.status || "Probation",
            marital_status: r.maritalStatus || null,
          };
        });

        await api.post("/employees/import", { employees: empInserts });
      }

      toast(
        appUiText("Import Successful"),
        alsoAddToEmployees
          ? appUiText("Successfully imported {{value0}} records into Candidates and Employees directory!", { value0: (inserts.length) })
          : appUiText("Successfully imported {{value0}} candidates!", { value0: (inserts.length) }),
        "success"
      );
      onSuccess();
      onClose();
    } catch (err: any) {
      console.error(err);
      toast(appUiText("Import Failed"), err?.message || appUiText("Could not insert records into database"), "error");
    } finally {
      setImporting(false);
    }
  };

  const validCount = parsedRows.filter((r) => r.isValid).length;
  const invalidCount = parsedRows.length - validCount;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-5xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-border overflow-hidden">
        {/* Modal Header */}
        <div className="p-6 border-b border-border flex items-start justify-between gap-4 bg-gradient-to-r from-slate-50 to-indigo-50/20 shrink-0">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
              <span>{$ui("Hiring Information Roster")}</span>
              <i className="ri-arrow-right-s-line text-xs" />
              <span className="text-primary font-bold">{$ui("Upload & Batch Import")}</span>
            </div>
            <h3 className="text-xl font-black text-foreground flex items-center gap-2">
              <i className="ri-upload-cloud-2-line text-primary" />{$ui("Import Hiring Information")}</h3>
            <p className="text-xs text-muted-foreground mt-1">{$ui("Batch import complete hiring records with all 33 standardized fields directly into the recruitment pipeline.")}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={downloadTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-border hover:border-primary text-primary text-xs font-bold rounded-xl shadow-2xs transition-all cursor-pointer"
              title={$ui("Download Excel template with all 33 columns")}
            >
              <i className="ri-file-excel-2-line text-emerald-600 text-sm" />
              <span>{$ui("Download Template (.xlsx)")}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-muted-foreground hover:text-foreground rounded-xl hover:bg-accent transition-colors cursor-pointer"
            >
              <i className="ri-close-line text-xl" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {/* Drag & Drop Upload Box */}
          <button
            type="button"
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            aria-label={$ui("Upload hiring spreadsheet")}
            onClick={() => fileInputRef.current?.click()}
            className={`block w-full border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${dropZoneClass(isDragging, Boolean(file))}`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="w-12 h-12 rounded-2xl bg-white shadow-xs border border-border flex items-center justify-center mx-auto mb-3 text-2xl text-primary">
              <i className={file ? "ri-file-excel-line text-emerald-600" : "ri-upload-cloud-line"} />
            </div>
            {file ? (
              <div>
                <p className="text-sm font-extrabold text-foreground">{file.name}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {$ui((file.size / 1024).toFixed(1))}{$ui("KB &bull; Click or drop another file to replace")}</p>
              </div>
            ) : (
              <div>
                <p className="text-sm font-extrabold text-foreground">{$ui("Drop your Excel or CSV spreadsheet here, or")}<span className="text-primary underline">{$ui("Browse")}</span>
                </p>
                <p className="text-xs text-muted-foreground mt-1">{$ui("Supports .xlsx, .xls, and .csv files formatted with the 33 standard hiring columns")}</p>
              </div>
            )}
          </button>

          {/* Validation & Preview Section */}
          {parsing && (
            <div className="py-8 text-center">
              <div className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              <p className="text-xs font-semibold text-muted-foreground">{$ui("Reading and validating spreadsheet data...")}</p>
            </div>
          )}

          {!parsing && parsedRows.length > 0 && (
            <div className="space-y-3">
              {/* Summary Stats Bar */}
              <div className="flex items-center justify-between p-3 bg-muted rounded-xl border border-border text-xs">
                <div className="flex items-center gap-4">
                  <span className="font-bold text-foreground">{$ui("Total Rows:")}<strong className="text-foreground">{parsedRows.length}</strong>
                  </span>
                  <span className="font-bold text-emerald-700 flex items-center gap-1">
                    <i className="ri-checkbox-circle-fill text-emerald-600" />{$ui("Valid:")}<strong>{validCount}</strong>
                  </span>
                  {invalidCount > 0 && (
                    <span className="font-bold text-rose-600 flex items-center gap-1">
                      <i className="ri-error-warning-fill" />{$ui("Requires Attention:")}<strong>{invalidCount}</strong>
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-muted-foreground">{$ui("Previewing all 33 mapped fields")}</span>
              </div>

              {/* Scrollable Preview Grid */}
              <div className="border border-border rounded-2xl overflow-hidden shadow-2xs">
                <div className="overflow-x-auto max-h-[320px]">
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead className="bg-muted sticky top-0 z-10 text-foreground font-extrabold text-[10px] uppercase tracking-wider border-b border-border">
                      <tr>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Status")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Row #")}</th>
                        <th className="p-2.5 whitespace-nowrap">ID</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Full Name")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("KH Name")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Gender")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Code BU")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("BU Full Name")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Handle BU")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Division")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Department")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Position")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Working Hour")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Total Working Day")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Employment Type")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Start Date")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Working Location")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Site")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("National ID")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Date of Birth")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Current Address")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Basic Salary")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Tax Method")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Allowance")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Line Manager")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Contract Type")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Date End of FDC")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Bank Account")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("NSSF")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Email")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Phone")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Emergency Name")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Emergency Phone")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Status")}</th>
                        <th className="p-2.5 whitespace-nowrap">{$ui("Marital Status")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border bg-white">
                      {parsedRows.map((r) => (
                        <tr
                          key={r.rowNumber}
                          className={r.isValid ? "hover:bg-accent" : "bg-rose-50/30"}
                        >
                          <td className="p-2.5 whitespace-nowrap">
                            {r.isValid ? (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">{$ui("Ready")}</span>
                            ) : (
                              <span
                                className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-50 text-rose-700 border border-rose-200 cursor-help"
                                title={r.errors.join(", ")}
                              >
                                {r.errors[0]}
                              </span>
                            )}
                          </td>
                          <td className="p-2.5 text-muted-foreground font-mono">#{r.rowNumber}</td>
                          <td className="p-2.5 font-bold text-foreground whitespace-nowrap">{r.id || $ui("Auto")}</td>
                          <td className="p-2.5 font-extrabold text-foreground whitespace-nowrap">{r.fullName}</td>
                          <td className="p-2.5 text-foreground whitespace-nowrap">{r.khName || "—"}</td>
                          <td className="p-2.5 text-foreground whitespace-nowrap">{r.gender || "—"}</td>
                          <td className="p-2.5 text-foreground whitespace-nowrap font-mono">{r.codeBu || "—"}</td>
                          <td className="p-2.5 text-foreground whitespace-nowrap">{r.buFullName || "—"}</td>
                          <td className="p-2.5 text-foreground whitespace-nowrap">{r.handleBu || "—"}</td>
                          <td className="p-2.5 text-foreground whitespace-nowrap">{r.division || "—"}</td>
                          <td className="p-2.5 text-foreground whitespace-nowrap">{r.department || "—"}</td>
                          <td className="p-2.5 text-foreground whitespace-nowrap font-semibold">{r.position || "—"}</td>
                          <td className="p-2.5 text-foreground whitespace-nowrap">{r.workingHour || "—"}</td>
                          <td className="p-2.5 text-foreground whitespace-nowrap">{r.totalWorkingDays || "—"}</td>
                          <td className="p-2.5 text-foreground whitespace-nowrap">{r.employmentType || "—"}</td>
                          <td className="p-2.5 text-foreground whitespace-nowrap">{r.startDate || "—"}</td>
                          <td className="p-2.5 text-foreground whitespace-nowrap">{r.workingLocation || "—"}</td>
                          <td className="p-2.5 text-foreground whitespace-nowrap font-semibold text-indigo-700">{r.site || "—"}</td>
                          <td className="p-2.5 text-foreground whitespace-nowrap font-mono">{r.nationalId || "—"}</td>
                          <td className="p-2.5 text-foreground whitespace-nowrap">{r.dob || "—"}</td>
                          <td className="p-2.5 text-foreground whitespace-nowrap">{r.currentAddress || "—"}</td>
                          <td className="p-2.5 text-foreground font-bold whitespace-nowrap">
                            {r.basicSalary != null ? $ui("${{value0}}", { value0: (r.basicSalary) }) : "—"}
                          </td>
                          <td className="p-2.5 text-foreground whitespace-nowrap">{r.taxMethod || "—"}</td>
                          <td className="p-2.5 text-foreground whitespace-nowrap">{r.allowance || "—"}</td>
                          <td className="p-2.5 text-foreground whitespace-nowrap">{r.lineManager || "—"}</td>
                          <td className="p-2.5 text-foreground whitespace-nowrap">{r.contractType || "—"}</td>
                          <td className="p-2.5 text-foreground whitespace-nowrap">{r.fdcEndDate || "—"}</td>
                          <td className="p-2.5 text-foreground whitespace-nowrap font-mono">{r.bankAccount || "—"}</td>
                          <td className="p-2.5 text-foreground whitespace-nowrap font-mono">{r.nssf || "—"}</td>
                          <td className="p-2.5 text-foreground whitespace-nowrap">{r.email || "—"}</td>
                          <td className="p-2.5 text-foreground whitespace-nowrap">{r.phone || "—"}</td>
                          <td className="p-2.5 text-foreground whitespace-nowrap">{r.emergencyContactName || "—"}</td>
                          <td className="p-2.5 text-foreground whitespace-nowrap">{r.emergencyPhoneNumber || "—"}</td>
                          <td className="p-2.5 text-foreground whitespace-nowrap">{r.status || "—"}</td>
                          <td className="p-2.5 text-foreground whitespace-nowrap">{r.maritalStatus || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 sm:p-5 border-t border-border bg-muted flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={importing}
            className="px-4 py-2 text-xs font-bold text-foreground hover:text-foreground hover:bg-accent rounded-xl transition-colors cursor-pointer self-start sm:self-auto"
          >{$ui("Cancel")}</button>

          <div className="flex flex-wrap items-center gap-3">
            <label aria-label={$ui("Also register into Employees Directory")} className="flex items-center gap-2 cursor-pointer text-xs font-bold text-foreground bg-white px-3 py-2 rounded-xl border border-border shadow-2xs hover:bg-accent transition-colors">
              <input
                type="checkbox"
                checked={alsoAddToEmployees}
                onChange={(e) => setAlsoAddToEmployees(e.target.checked)}
                className="rounded text-primary focus:ring-primary cursor-pointer"
              />
              <span className="flex items-center gap-1">
                <span>{$ui("Also register into")}{" "}</span>
                <span className="font-extrabold text-primary">{$ui("Employees Directory (/employees)")}</span>
              </span>
            </label>

            <button
              type="button"
              onClick={handleCommitImport}
              disabled={importing || validCount === 0}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary hover:bg-primary text-primary-foreground text-xs font-extrabold rounded-xl shadow-md transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {importing ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>{$ui("Importing")}{" "}{validCount}{" "}{$ui("Records...")}</span>
                </>
              ) : (
                <>
                  <i className="ri-check-double-line text-sm" />
                  <span>{$ui("Commit Import (")}{validCount}{" "}{$ui("valid records)")}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});
