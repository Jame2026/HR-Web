import { withAppPrintFont } from "@/lib/appPrintFont";
import { utils, writeFile } from "@/lib/xlsx";

export interface EmployeeDeviceExportRow {
  employeeId: string;
  name: string;
  department: string;
  pin: string;
  status: string;
}

export interface EmployeeDeviceExport {
  device: string;
  serial: string;
  rows: EmployeeDeviceExportRow[];
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char] || char);

const exportedAt = () => new Date().toLocaleString("en-GB", { timeZone: "Asia/Phnom_Penh" });
const fileDate = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Phnom_Penh" });

export function exportEmployeeDevicesXLSX({ device, serial, rows }: EmployeeDeviceExport) {
  const time = exportedAt();
  const sheet = utils.json_to_sheet(rows.map((row) => ({
    Device: device,
    Serial: serial,
    "Exported at": time,
    "Employee ID": row.employeeId,
    Name: row.name,
    Department: row.department,
    PIN: row.pin,
    Status: row.status,
  })));
  const workbook = utils.book_new();
  utils.book_append_sheet(workbook, sheet, "Employee Devices");
  writeFile(workbook, `employee_on_devices_${fileDate()}.xlsx`);
}

export function exportEmployeeDevicesPDF({ device, serial, rows }: EmployeeDeviceExport) {
  const printWindow = window.open("", "_blank");
  if (!printWindow) return false;

  const tableRows = rows.map((row) => `
    <tr><td>${escapeHtml(row.employeeId)}</td><td>${escapeHtml(row.name)}</td>
    <td>${escapeHtml(row.department)}</td><td>${escapeHtml(row.pin)}</td><td>${escapeHtml(row.status)}</td></tr>`).join("");

  const html = `<!doctype html><html><head><meta charset="utf-8">
    <title>Employee On Devices - ${fileDate()}</title>
    <style>
      @page { size: landscape; margin: 12mm; }
      body { font: 10px Arial, sans-serif; color: #1e293b; }
      h1 { font-size: 18px; margin: 0 0 4px; }
      p { color: #64748b; margin: 0 0 14px; }
      table { border-collapse: collapse; width: 100%; }
      th, td { border: 1px solid #cbd5e1; padding: 6px; text-align: left; vertical-align: top; }
      th { background: #f1f5f9; }
      tr { page-break-inside: avoid; }
    </style></head><body>
    <h1>Employee On Devices</h1>
    <p>${escapeHtml(device)} · ${escapeHtml(serial)} · ${rows.length} employee(s) · ${exportedAt()}</p>
    <table><thead><tr><th>Employee ID</th><th>Name</th><th>Department</th><th>PIN</th><th>Status</th></tr></thead>
    <tbody>${tableRows}</tbody></table>
    <script>window.addEventListener('load', () => window.print());</script>
    </body></html>`;
  printWindow.location.href = URL.createObjectURL(new Blob([withAppPrintFont(html)], { type: "text/html;charset=utf-8" }));
  return true;
}
