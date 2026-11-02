const fs = require('fs');
const path = require('path');

// 1. Update CreateMissionPage.tsx
const pagePath = path.resolve('client/src/features/operations/missions/CreateMissionPage.tsx');
let pageCode = fs.readFileSync(pagePath, 'utf8');

pageCode = pageCode.replace(/\r\n/g, '\n');

// Remove section3Tab state
pageCode = pageCode.replace(
  /\n\s*\/\/ Tabs for section 3\n\s*const \[section3Tab, setSection3Tab\] = useState<"employee_on_mission" \| "approver_info">\("employee_on_mission"\);\n/,
  '\n'
);

const oldBlock = `        {/* ========================================================= */}
        {/* SECTION 3: TABS (Employee on Mission / Approver Info)     */}
        {/* ========================================================= */}
        <div className="space-y-4 pt-6 border-t border-slate-100 dark:border-slate-800">
          {/* Section Tabs Header */}
          <div className="flex items-center gap-8 border-b border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setSection3Tab("employee_on_mission")}
              className={\`pb-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer \${
                section3Tab === "employee_on_mission"
                  ? "border-[#0284c7] text-[#0284c7] font-bold"
                  : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }\`}
            >
              Employee on Mission
            </button>

            <button
              type="button"
              onClick={() => setSection3Tab("approver_info")}
              className={\`pb-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer \${
                section3Tab === "approver_info"
                  ? "border-[#0284c7] text-[#0284c7] font-bold"
                  : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }\`}
            >
              Approver Information
            </button>
          </div>

          {/* TAB 1: Employee on Mission */}
          {section3Tab === "employee_on_mission" ? (
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">
                  EMPLOYEE ON MISSION
                </h3>
                <button
                  type="button"
                  onClick={() => setIsAddOtherModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#0284c7] text-[#0284c7] hover:bg-sky-50 dark:hover:bg-sky-950/40 rounded text-xs font-medium cursor-pointer transition-colors shadow-2xs"
                >
                  <i className="ri-add-circle-line text-sm" />
                  <span>Add Employees</span>
                </button>
              </div>

              {/* Table matching screenshot */}
              <div className="border border-slate-200 dark:border-slate-700 rounded-md overflow-hidden text-xs">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="py-2.5 px-4 w-12 text-center">No.</th>
                      <th className="py-2.5 px-4">Employee Code</th>
                      <th className="py-2.5 px-4">Employee Name</th>
                      <th className="py-2.5 px-4">Department</th>
                      <th className="py-2.5 px-4">Designation</th>
                      <th className="py-2.5 px-4 w-12 text-center"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedOthers.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-4 px-4 text-center bg-white dark:bg-slate-900 text-slate-400 select-none font-normal"
                        >
                          Empty Allotment
                        </td>
                      </tr>
                    ) : (
                      selectedOthers.map((emp, idx) => {
                        const name = (
                          emp.display_name?.trim() ||
                          emp.full_name?.trim() ||
                          \`\${emp.last_name || ""} \${emp.first_name || ""}\`
                        ).trim();
                        return (
                          <tr
                            key={emp.id}
                            className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50/60 dark:hover:bg-slate-800/60 transition-colors"
                          >
                            <td className="py-2.5 px-4 text-center text-slate-400 font-semibold">{idx + 1}</td>
                            <td className="py-2.5 px-4 font-mono font-medium text-slate-700 dark:text-slate-200">
                              {emp.employee_code || emp.biometric_user_id || "—"}
                            </td>
                            <td className="py-2.5 px-4 font-bold text-slate-900 dark:text-slate-100">
                              {name}
                            </td>
                            <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                              {emp.department || "—"}
                            </td>
                            <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                              {emp.role || "—"}
                            </td>
                            <td className="py-2.5 px-4 text-center">
                              <button
                                type="button"
                                onClick={() => setSelectedOthers((prev) => prev.filter((o) => o.id !== emp.id))}
                                className="text-slate-400 hover:text-rose-500 cursor-pointer transition-colors p-1"
                                title="Remove employee"
                              >
                                <i className="ri-close-line text-sm" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            /* TAB 2: Approver Information */
            <div className="space-y-3 pt-1">
              <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">
                APPROVER INFORMATION
              </h3>

              <div className="border border-slate-200 dark:border-slate-700 rounded-md overflow-hidden text-xs">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="py-2.5 px-4 w-12 text-center">No.</th>
                      <th className="py-2.5 px-4 w-36">Approval condition</th>
                      <th className="py-2.5 px-4 w-40">Flow title</th>
                      <th className="py-2.5 px-4 w-36">Flow Type</th>
                      <th className="py-2.5 px-4">Approver</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    <tr className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-4 text-center text-slate-400 font-semibold">1</td>
                      <td className="py-2.5 px-4 font-bold text-slate-700 dark:text-slate-200">AND</td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 font-medium">Direct Supervisor</td>
                      <td className="py-2.5 px-4">
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium border border-slate-200 dark:border-slate-700">
                          Supervisor
                        </span>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {supervisorAvatarUrl ? (
                            <img
                              src={supervisorAvatarUrl}
                              alt={displayedSupervisorName}
                              className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700 shadow-2xs"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full border border-slate-200/80 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs text-slate-700 dark:text-slate-200 font-bold text-xs">
                              {getApproverInitials(displayedSupervisorName)}
                            </div>
                          )}
                          <div className="flex flex-col min-w-0">
                            <span className="font-semibold text-xs text-slate-900 dark:text-white truncate leading-tight">
                              {displayedSupervisorName}
                            </span>
                            {supervisorPosition && (
                              <span className="text-[11px] font-medium text-[#0284c7] dark:text-[#38bdf8] truncate leading-tight">
                                {supervisorPosition}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                    <tr className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-4 text-center text-slate-400 font-semibold">2</td>
                      <td className="py-2.5 px-4 font-bold text-slate-700 dark:text-slate-200">AND</td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 font-medium">Head of Department / HR</td>
                      <td className="py-2.5 px-4">
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium border border-slate-200 dark:border-slate-700">
                          HR Admin
                        </span>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {hodAvatarUrl ? (
                            <img
                              src={hodAvatarUrl}
                              alt={displayedHodName}
                              className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700 shadow-2xs"
                            />
                          ) : isSpecificHod ? (
                            <div className="w-8 h-8 rounded-full border border-slate-200/80 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs text-slate-700 dark:text-slate-200 font-bold text-xs">
                              {getApproverInitials(displayedHodName)}
                            </div>
                          ) : (
                            <div className="w-8 h-8 rounded-full border border-slate-200/80 dark:border-slate-700 bg-sky-50 dark:bg-sky-950/40 text-[#0284c7] dark:text-sky-400 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs font-bold text-xs">
                              <i className="ri-user-star-line text-sm" />
                            </div>
                          )}
                          <div className="flex flex-col min-w-0">
                            <span className="font-semibold text-xs text-slate-900 dark:text-white truncate leading-tight">
                              {displayedHodName}
                            </span>
                            {hodPosition && (
                              <span className="text-[11px] font-medium text-[#0284c7] dark:text-[#38bdf8] truncate leading-tight">
                                {hodPosition}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>`;

const newBlock = `        {/* ========================================================= */}
        {/* SECTION 3: EMPLOYEE ON MISSION                            */}
        {/* ========================================================= */}
        <div className="space-y-3 pt-6 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">
              EMPLOYEE ON MISSION
            </h3>
            <button
              type="button"
              onClick={() => setIsAddOtherModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#0284c7] text-[#0284c7] hover:bg-sky-50 dark:hover:bg-sky-950/40 rounded text-xs font-medium cursor-pointer transition-colors shadow-2xs"
            >
              <i className="ri-add-circle-line text-sm" />
              <span>Add Employees</span>
            </button>
          </div>

          {/* Table matching screenshot */}
          <div className="border border-slate-200 dark:border-slate-700 rounded-md overflow-hidden text-xs">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="py-2.5 px-4 w-12 text-center">No.</th>
                  <th className="py-2.5 px-4">Employee Code</th>
                  <th className="py-2.5 px-4">Employee Name</th>
                  <th className="py-2.5 px-4">Department</th>
                  <th className="py-2.5 px-4">Designation</th>
                  <th className="py-2.5 px-4 w-12 text-center"></th>
                </tr>
              </thead>
              <tbody>
                {selectedOthers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-4 px-4 text-center bg-white dark:bg-slate-900 text-slate-400 select-none font-normal"
                    >
                      Empty Allotment
                    </td>
                  </tr>
                ) : (
                  selectedOthers.map((emp, idx) => {
                    const name = (
                      emp.display_name?.trim() ||
                      emp.full_name?.trim() ||
                      \`\${emp.last_name || ""} \${emp.first_name || ""}\`
                    ).trim();
                    return (
                      <tr
                        key={emp.id}
                        className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50/60 dark:hover:bg-slate-800/60 transition-colors"
                      >
                        <td className="py-2.5 px-4 text-center text-slate-400 font-semibold">{idx + 1}</td>
                        <td className="py-2.5 px-4 font-mono font-medium text-slate-700 dark:text-slate-200">
                          {emp.employee_code || emp.biometric_user_id || "—"}
                        </td>
                        <td className="py-2.5 px-4 font-bold text-slate-900 dark:text-slate-100">
                          {name}
                        </td>
                        <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                          {emp.department || "—"}
                        </td>
                        <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                          {emp.role || "—"}
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => setSelectedOthers((prev) => prev.filter((o) => o.id !== emp.id))}
                            className="text-slate-400 hover:text-rose-500 cursor-pointer transition-colors p-1"
                            title="Remove employee"
                          >
                            <i className="ri-close-line text-sm" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ========================================================= */}
        {/* SECTION 4: APPROVER INFORMATION                           */}
        {/* ========================================================= */}
        <div className="space-y-3 pt-6 border-t border-slate-100 dark:border-slate-800">
          <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">
            APPROVER INFORMATION
          </h3>

          <div className="border border-slate-200 dark:border-slate-700 rounded-md overflow-hidden text-xs">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="py-2.5 px-4 w-12 text-center">No.</th>
                  <th className="py-2.5 px-4 w-36">Approval condition</th>
                  <th className="py-2.5 px-4 w-40">Flow title</th>
                  <th className="py-2.5 px-4 w-36">Flow Type</th>
                  <th className="py-2.5 px-4">Approver</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                <tr className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-4 text-center text-slate-400 font-semibold">1</td>
                  <td className="py-2.5 px-4 font-bold text-slate-700 dark:text-slate-200">AND</td>
                  <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 font-medium">Direct Supervisor</td>
                  <td className="py-2.5 px-4">
                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium border border-slate-200 dark:border-slate-700">
                      Supervisor
                    </span>
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {supervisorAvatarUrl ? (
                        <img
                          src={supervisorAvatarUrl}
                          alt={displayedSupervisorName}
                          className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700 shadow-2xs"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full border border-slate-200/80 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs text-slate-700 dark:text-slate-200 font-bold text-xs">
                          {getApproverInitials(displayedSupervisorName)}
                        </div>
                      )}
                      <div className="flex flex-col min-w-0">
                        <span className="font-semibold text-xs text-slate-900 dark:text-white truncate leading-tight">
                          {displayedSupervisorName}
                        </span>
                        {supervisorPosition && (
                          <span className="text-[11px] font-medium text-[#0284c7] dark:text-[#38bdf8] truncate leading-tight">
                            {supervisorPosition}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
                <tr className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-4 text-center text-slate-400 font-semibold">2</td>
                  <td className="py-2.5 px-4 font-bold text-slate-700 dark:text-slate-200">AND</td>
                  <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 font-medium">Head of Department / HR</td>
                  <td className="py-2.5 px-4">
                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium border border-slate-200 dark:border-slate-700">
                      HR Admin
                    </span>
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {hodAvatarUrl ? (
                        <img
                          src={hodAvatarUrl}
                          alt={displayedHodName}
                          className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700 shadow-2xs"
                        />
                      ) : isSpecificHod ? (
                        <div className="w-8 h-8 rounded-full border border-slate-200/80 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs text-slate-700 dark:text-slate-200 font-bold text-xs">
                          {getApproverInitials(displayedHodName)}
                        </div>
                      ) : (
                        <div className="w-8 h-8 rounded-full border border-slate-200/80 dark:border-slate-700 bg-sky-50 dark:bg-sky-950/40 text-[#0284c7] dark:text-sky-400 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs font-bold text-xs">
                          <i className="ri-user-star-line text-sm" />
                        </div>
                      )}
                      <div className="flex flex-col min-w-0">
                        <span className="font-semibold text-xs text-slate-900 dark:text-white truncate leading-tight">
                          {displayedHodName}
                        </span>
                        {hodPosition && (
                          <span className="text-[11px] font-medium text-[#0284c7] dark:text-[#38bdf8] truncate leading-tight">
                            {hodPosition}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>`;

if (!pageCode.includes(oldBlock)) {
  console.error('Could not find oldBlock in CreateMissionPage.tsx');
  process.exit(1);
}

pageCode = pageCode.replace(oldBlock, newBlock);
fs.writeFileSync(pagePath, pageCode, 'utf8');
console.log('Successfully updated CreateMissionPage.tsx');

// 2. Update CreateMissionModal.tsx
const modalPath = path.resolve('client/src/features/time-attendance/attendance/components/schedule-matrix/CreateMissionModal.tsx');
let modalCode = fs.readFileSync(modalPath, 'utf8');
modalCode = modalCode.replace(/\r\n/g, '\n');

// Remove section3Tab state
modalCode = modalCode.replace(
  /\n\s*const \[section3Tab, setSection3Tab\] = useState<"employee_on_mission" \| "approver_info">\("employee_on_mission"\);\n/,
  '\n'
);

const oldModalBlock = `          <div className="space-y-4 pt-4 border-t border-gray-100 dark:border-slate-800">
            <div className="flex items-center gap-8 border-b border-gray-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setSection3Tab("employee_on_mission")}
                className={\`pb-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer \${
                  section3Tab === "employee_on_mission"
                    ? "border-[#0284c7] text-[#0284c7] font-bold"
                    : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }\`}
              >
                Employee on Mission
              </button>
              <button
                type="button"
                onClick={() => setSection3Tab("approver_info")}
                className={\`pb-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer \${
                  section3Tab === "approver_info"
                    ? "border-[#0284c7] text-[#0284c7] font-bold"
                    : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }\`}
              >
                Approver Information
              </button>
            </div>

            {section3Tab === "employee_on_mission" ? (
              <MissionOtherEmployeesTable
                allEmployees={employees}
                mainEmployeeId={selectedEmpId}
                selectedOthers={selectedOthers}
                onAddEmployee={(e) => setSelectedOthers((prev) => [...prev, e])}
                onRemoveEmployee={(id) => setSelectedOthers((prev) => prev.filter((o) => o.id !== id))}
              />
            ) : (
              <div className="space-y-3 pt-1">
                <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">
                  APPROVER INFORMATION
                </h3>
                <div className="border border-slate-200 dark:border-slate-700 rounded-md overflow-hidden text-xs">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        <th className="py-2.5 px-3 w-12 text-center">No.</th>
                        <th className="py-2.5 px-3 w-36">Approval condition</th>
                        <th className="py-2.5 px-3 w-40">Flow title</th>
                        <th className="py-2.5 px-3 w-36">Flow Type</th>
                        <th className="py-2.5 px-3">Approver</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      <tr className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-3 text-center text-slate-400 font-semibold">1</td>
                        <td className="py-2.5 px-3 font-bold text-slate-700 dark:text-slate-200">AND</td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 font-medium">Direct Supervisor</td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium border border-slate-200 dark:border-slate-700">
                            Supervisor
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {supervisorAvatarUrl ? (
                              <img
                                src={supervisorAvatarUrl}
                                alt={displayedSupervisorName}
                                className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700 shadow-2xs"
                              />
                            ) : (
                              <div className="w-8 h-8 rounded-full border border-slate-200/80 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs text-slate-700 dark:text-slate-200 font-bold text-xs">
                                {getApproverInitials(displayedSupervisorName)}
                              </div>
                            )}
                            <div className="flex flex-col min-w-0">
                              <span className="font-semibold text-xs text-slate-900 dark:text-white truncate leading-tight">
                                {displayedSupervisorName}
                              </span>
                              {supervisorPosition && (
                                <span className="text-[11px] font-medium text-[#0284c7] dark:text-[#38bdf8] truncate leading-tight">
                                  {supervisorPosition}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                      <tr className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-3 text-center text-slate-400 font-semibold">2</td>
                        <td className="py-2.5 px-3 font-bold text-slate-700 dark:text-slate-200">AND</td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 font-medium">Head of Department / HR</td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium border border-slate-200 dark:border-slate-700">
                            HR Admin
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {hodAvatarUrl ? (
                              <img
                                src={hodAvatarUrl}
                                alt={displayedHodName}
                                className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700 shadow-2xs"
                              />
                            ) : isSpecificHod ? (
                              <div className="w-8 h-8 rounded-full border border-slate-200/80 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs text-slate-700 dark:text-slate-200 font-bold text-xs">
                                {getApproverInitials(displayedHodName)}
                              </div>
                            ) : (
                              <div className="w-8 h-8 rounded-full border border-slate-200/80 dark:border-slate-700 bg-sky-50 dark:bg-sky-950/40 text-[#0284c7] dark:text-sky-400 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs font-bold text-xs">
                                <i className="ri-user-star-line text-sm" />
                              </div>
                            )}
                            <div className="flex flex-col min-w-0">
                              <span className="font-semibold text-xs text-slate-900 dark:text-white truncate leading-tight">
                                {displayedHodName}
                              </span>
                              {hodPosition && (
                                <span className="text-[11px] font-medium text-[#0284c7] dark:text-[#38bdf8] truncate leading-tight">
                                  {hodPosition}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>`;

const newModalBlock = `          <div className="space-y-3 pt-4 border-t border-gray-100 dark:border-slate-800">
            <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">
              EMPLOYEE ON MISSION
            </h3>
            <MissionOtherEmployeesTable
              allEmployees={employees}
              mainEmployeeId={selectedEmpId}
              selectedOthers={selectedOthers}
              onAddEmployee={(e) => setSelectedOthers((prev) => [...prev, e])}
              onRemoveEmployee={(id) => setSelectedOthers((prev) => prev.filter((o) => o.id !== id))}
            />
          </div>

          <div className="space-y-3 pt-4 border-t border-gray-100 dark:border-slate-800">
            <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">
              APPROVER INFORMATION
            </h3>
            <div className="border border-slate-200 dark:border-slate-700 rounded-md overflow-hidden text-xs">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="py-2.5 px-3 w-12 text-center">No.</th>
                    <th className="py-2.5 px-3 w-36">Approval condition</th>
                    <th className="py-2.5 px-3 w-40">Flow title</th>
                    <th className="py-2.5 px-3 w-36">Flow Type</th>
                    <th className="py-2.5 px-3">Approver</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  <tr className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 text-center text-slate-400 font-semibold">1</td>
                    <td className="py-2.5 px-3 font-bold text-slate-700 dark:text-slate-200">AND</td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 font-medium">Direct Supervisor</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium border border-slate-200 dark:border-slate-700">
                        Supervisor
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {supervisorAvatarUrl ? (
                          <img
                            src={supervisorAvatarUrl}
                            alt={displayedSupervisorName}
                            className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700 shadow-2xs"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full border border-slate-200/80 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs text-slate-700 dark:text-slate-200 font-bold text-xs">
                            {getApproverInitials(displayedSupervisorName)}
                          </div>
                        )}
                        <div className="flex flex-col min-w-0">
                          <span className="font-semibold text-xs text-slate-900 dark:text-white truncate leading-tight">
                            {displayedSupervisorName}
                          </span>
                          {supervisorPosition && (
                            <span className="text-[11px] font-medium text-[#0284c7] dark:text-[#38bdf8] truncate leading-tight">
                              {supervisorPosition}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                  <tr className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 text-center text-slate-400 font-semibold">2</td>
                    <td className="py-2.5 px-3 font-bold text-slate-700 dark:text-slate-200">AND</td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 font-medium">Head of Department / HR</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium border border-slate-200 dark:border-slate-700">
                        HR Admin
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {hodAvatarUrl ? (
                          <img
                            src={hodAvatarUrl}
                            alt={displayedHodName}
                            className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700 shadow-2xs"
                          />
                        ) : isSpecificHod ? (
                          <div className="w-8 h-8 rounded-full border border-slate-200/80 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs text-slate-700 dark:text-slate-200 font-bold text-xs">
                            {getApproverInitials(displayedHodName)}
                          </div>
                        ) : (
                          <div className="w-8 h-8 rounded-full border border-slate-200/80 dark:border-slate-700 bg-sky-50 dark:bg-sky-950/40 text-[#0284c7] dark:text-sky-400 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs font-bold text-xs">
                            <i className="ri-user-star-line text-sm" />
                          </div>
                        )}
                        <div className="flex flex-col min-w-0">
                          <span className="font-semibold text-xs text-slate-900 dark:text-white truncate leading-tight">
                            {displayedHodName}
                          </span>
                          {hodPosition && (
                            <span className="text-[11px] font-medium text-[#0284c7] dark:text-[#38bdf8] truncate leading-tight">
                              {hodPosition}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>`;

if (!modalCode.includes(oldModalBlock)) {
  console.error('Could not find oldModalBlock in CreateMissionModal.tsx');
  process.exit(1);
}

modalCode = modalCode.replace(oldModalBlock, newModalBlock);
fs.writeFileSync(modalPath, modalCode, 'utf8');
console.log('Successfully updated CreateMissionModal.tsx');

