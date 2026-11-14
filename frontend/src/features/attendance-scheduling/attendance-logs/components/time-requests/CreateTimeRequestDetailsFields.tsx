import type { Employee, WorkLocation } from "../../types";
import { EmployeeSearchSelect } from "@/features/employees-hr";

export type RequestPunchType = "in" | "out" | "both";

interface DetailsFieldsProps {
  id: string;
  employees: Employee[];
  employeeId: string;
  setEmployeeId: (value: string) => void;
  potentialApprovers: Employee[];
  approverId: string;
  setApproverId: (value: string) => void;
  date: string;
  setDate: (value: string) => void;
  requestType: RequestPunchType;
  setRequestType: (value: RequestPunchType) => void;
  timeIn: string;
  setTimeIn: (value: string) => void;
  timeOut: string;
  setTimeOut: (value: string) => void;
  workLocations: WorkLocation[];
  locationId: string;
  setLocationId: (value: string) => void;
}

export function CreateTimeRequestDetailsFields({
  id, employees, employeeId, setEmployeeId, potentialApprovers, approverId,
  setApproverId, date, setDate, requestType, setRequestType, timeIn, setTimeIn,
  timeOut, setTimeOut, workLocations, locationId, setLocationId,
}: Readonly<DetailsFieldsProps>) {
  return <>
          {/* Section 1: Employee */}
          <div className="space-y-1.5">
            <label htmlFor={`${id}-employee`} className="text-xs font-bold text-gray-700 dark:text-slate-300 flex items-center justify-between">
              <span>Select Employee <span className="text-rose-500">*</span></span>
              <span className="text-[11px] font-normal text-gray-400">Who is this request for?</span>
            </label>
            <EmployeeSearchSelect
              id={`${id}-employee`}
              employees={employees}
              value={employeeId}
              onChange={setEmployeeId}
              placeholder="Search employee by name, ID, department..."
            />
          </div>

          {/* Section 2: Assigned Approver (Supervisor) */}
          <div className="space-y-1.5 bg-blue-50/50 dark:bg-sky-950/20 p-3.5 rounded-2xl border border-blue-100/80 dark:border-sky-900/40">
            <label htmlFor={`${id}-approver`} className="text-xs font-bold text-blue-900 dark:text-sky-300 flex items-center gap-1.5">
              <i className="ri-shield-user-line text-sm" />
              <span>Assigned Approver (Supervisor / Manager) <span className="text-rose-500">*</span></span>
            </label>
            <EmployeeSearchSelect
              id={`${id}-approver`}
              employees={potentialApprovers}
              value={approverId}
              onChange={setApproverId}
              placeholder="Select supervisor who must confirm this punch..."
              excludeIds={employeeId ? [employeeId] : []}
            />
            <p className="text-[11px] text-blue-700/80 dark:text-sky-400/80 flex items-center gap-1 mt-1">
              <i className="ri-information-line text-xs shrink-0" />
              <span>
                Auto-assigned from employee's supervisor. <strong>The employee cannot self-approve.</strong>
              </span>
            </p>
          </div>

          {/* Section 3: Date & Punch Type */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor={`${id}-date`} className="text-xs font-bold text-gray-700 dark:text-slate-300">
                Adjustment Date <span className="text-rose-500">*</span>
              </label>
              <input
                id={`${id}-date`}
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-gray-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#253C7D]/20 dark:focus:ring-sky-500/20"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor={`${id}-type`} className="text-xs font-bold text-gray-700 dark:text-slate-300">
                Request Punch Type <span className="text-rose-500">*</span>
              </label>
              <select
                id={`${id}-type`}
                value={requestType}
                onChange={(e) => setRequestType(e.target.value as RequestPunchType)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-gray-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#253C7D]/20 dark:focus:ring-sky-500/20"
              >
                <option value="in">Clock In (Time In Only)</option>
                <option value="out">Clock Out (Time Out Only)</option>
                <option value="both">Both (Clock In &amp; Out)</option>
              </select>
            </div>
          </div>

          {/* Section 4: Punch Times */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(requestType === "in" || requestType === "both") && (
              <div className="space-y-1.5">
                <label htmlFor={`${id}-in`} className="text-xs font-bold text-gray-700 dark:text-slate-300 flex items-center gap-1">
                  <i className="ri-login-box-line text-emerald-600 text-sm" />
                  <span>Requested Clock In Time <span className="text-rose-500">*</span></span>
                </label>
                <input
                  id={`${id}-in`}
                  type="time"
                  required
                  value={timeIn}
                  onChange={(e) => setTimeIn(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-gray-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#253C7D]/20 dark:focus:ring-sky-500/20"
                />
              </div>
            )}

            {(requestType === "out" || requestType === "both") && (
              <div className="space-y-1.5">
                <label htmlFor={`${id}-out`} className="text-xs font-bold text-gray-700 dark:text-slate-300 flex items-center gap-1">
                  <i className="ri-logout-box-line text-blue-600 text-sm" />
                  <span>Requested Clock Out Time <span className="text-rose-500">*</span></span>
                </label>
                <input
                  id={`${id}-out`}
                  type="time"
                  required
                  value={timeOut}
                  onChange={(e) => setTimeOut(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-gray-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#253C7D]/20 dark:focus:ring-sky-500/20"
                />
              </div>
            )}
          </div>

          {/* Section 5: Work Location */}
          {workLocations.length > 0 && (
            <div className="space-y-1.5">
              <label htmlFor={`${id}-location`} className="text-xs font-bold text-gray-700 dark:text-slate-300">
                Work Location / Branch Site
              </label>
              <select
                id={`${id}-location`}
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-gray-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#253C7D]/20 dark:focus:ring-sky-500/20"
              >
                <option value="">Default Branch Site</option>
                {workLocations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name} {loc.is_default ? "(Default)" : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

  </>;
}
