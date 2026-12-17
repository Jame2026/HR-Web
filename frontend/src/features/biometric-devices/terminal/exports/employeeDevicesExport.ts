import { withAppPrintFont } from "@/lib/appPrintFont";
import { utils, writeFile } from "@/lib/xlsx";

export interface EmployeeDeviceExportRow {
  deviceUserId: string;
  employeeCode: string;
  employeeName: string;
  email: string;
  department: string;
  branch: string;
  site: string;
  enrollmentStatus: string;
  terminal: string;
  terminalSerial: string;
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char] || char);

const dateStamp = () => new Date().toISOString().slice(0, 10);

export function exportEmployeeDevicesXLSX(rows: EmployeeDeviceExportRow[]) {
  const sheet = utils.json_to_sheet(rows.map((row) => ({
    "Device User ID": row.deviceUserId,
    "Employee Code": row.employeeCode,
    Employee: row.employeeName,
    Email: row.email,
    Department: row.department,
    Branch: row.branch,
    Site: row.site,
    "Enrollment Status": row.enrollmentStatus,
    Terminal: row.terminal,
    "Terminal Serial": row.terminalSerial,
  })));
  const workbook = utils.book_new();
  utils.book_append_sheet(workbook, sheet, "Employee Devices");
  writeFile(workbook, `employee_on_devices_${dateStamp()}.xlsx`);
}

export function exportEmployeeDevicesPDF(rows: EmployeeDeviceExportRow[]) {
  const printWindow = window.open("", "_blank");
  if (!printWindow) return false;

  const tableRows = rows.map((row, index) => `
    <tr>
      <td>${index + 1}</td><td>${escapeHtml(row.deviceUserId || "Not mapped")}</td>
      <td>${escapeHtml(row.employeeCode)}</td><td>${escapeHtml(row.employeeName)}</td>
      <td>${escapeHtml(row.department)}</td><td>${escapeHtml(row.branch)}</td>
      <td>${escapeHtml(row.site)}</td><td>${escapeHtml(row.enrollmentStatus)}</td>
      <td>${escapeHtml(row.terminal)}<br><small>${escapeHtml(row.terminalSerial)}</small></td>
    </tr>`).join("");

  const html = `<!doctype html><html><head><meta charset="utf-8">
    <title>Employee On Devices - ${dateStamp()}</title>
    <style>
      @page { size: landscape; margin: 12mm; }
      body { font: 10px Arial, sans-serif; color: #1e293b; }
      h1 { font-size: 18px; margin: 0 0 4px; }
      p { color: #64748b; margin: 0 0 14px; }
      table { border-collapse: collapse; width: 100%; }
      th, td { border: 1px solid #cbd5e1; padding: 6px; text-align: left; vertical-align: top; }
      th { background: #eff6ff; color: #1e3a8a; }
      tr { page-break-inside: avoid; }
      small { color: #64748b; }
    </style></head><body>
    <h1>Employee On Devices</h1>
    <p>${rows.length} employee record(s) · Generated ${dateStamp()}</p>
    <table><thead><tr><th>No.</th><th>Device User ID</th><th>Employee Code</th><th>Employee</th>
    <th>Department</th><th>Branch</th><th>Site</th><th>Enrollment Status</th><th>Terminal</th></tr></thead>
    <tbody>${tableRows || '<tr><td colspan="9">No employee records</td></tr>'}</tbody></table>
    <script>window.addEventListener('load', () => window.print());</script>
    </body></html>`;
  printWindow.location.href = URL.createObjectURL(new Blob([withAppPrintFont(html)], { type: "text/html;charset=utf-8" }));
  return true;
}
