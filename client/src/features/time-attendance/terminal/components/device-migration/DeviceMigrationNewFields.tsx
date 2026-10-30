import React from "react";

interface DeviceMigrationNewFieldsProps {
  tcpPort: string;
  setTcpPort: (val: string) => void;
  machineId: string;
  setMachineId: (val: string) => void;
  password: string;
  setPassword: (val: string) => void;
}

export function DeviceMigrationNewFields({
  tcpPort,
  setTcpPort,
  machineId,
  setMachineId,
  password,
  setPassword,
}: DeviceMigrationNewFieldsProps) {
  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
        <label className="text-xs text-gray-700 dark:text-slate-300 w-32 shrink-0 sm:text-right">
          TCP Port <span className="text-red-500">*</span>
        </label>
        <div className="w-full max-w-md">
          <input
            type="text"
            value={tcpPort}
            onChange={(e) => setTcpPort(e.target.value)}
            placeholder="TCP Port"
            className="w-full px-3 py-1.5 text-xs border border-gray-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-gray-700 dark:text-white focus:outline-none focus:border-[#2196F3]"
          />
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
        <label className="text-xs text-gray-700 dark:text-slate-300 w-32 shrink-0 sm:text-right">
          Machine ID
        </label>
        <div className="w-full max-w-md">
          <input
            type="text"
            value={machineId}
            onChange={(e) => setMachineId(e.target.value)}
            placeholder="Machine ID"
            className="w-full px-3 py-1.5 text-xs border border-gray-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-gray-700 dark:text-white focus:outline-none focus:border-[#2196F3]"
          />
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
        <label className="text-xs text-gray-700 dark:text-slate-300 w-32 shrink-0 sm:text-right">
          Password
        </label>
        <div className="w-full max-w-md">
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            className="w-full px-3 py-1.5 text-xs border border-gray-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-gray-700 dark:text-white focus:outline-none focus:border-[#2196F3]"
          />
        </div>
      </div>
    </>
  );
}

