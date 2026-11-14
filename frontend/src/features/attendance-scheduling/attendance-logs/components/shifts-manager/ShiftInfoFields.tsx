interface Props {
  id: string; code: string; setCode: (value: string) => void;
  color: string; setColor: (value: string) => void; name: string; setName: (value: string) => void;
  mustCheckIn: boolean; setMustCheckIn: (value: boolean) => void;
  mustCheckOut: boolean; setMustCheckOut: (value: boolean) => void;
}

export function ShiftInfoFields({ id, code, setCode, color, setColor, name, setName, mustCheckIn, setMustCheckIn, mustCheckOut, setMustCheckOut }: Readonly<Props>) {
  return (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-6 border border-gray-200/80 dark:border-slate-800 shadow-2xs space-y-4">
          <h3 className="text-xs font-bold text-gray-900 dark:text-slate-100 uppercase tracking-wider pb-3 border-b border-gray-100 dark:border-slate-800 flex items-center gap-2">
            <i className="ri-information-line text-base text-[#253C7D] dark:text-sky-400" />
            <span>Shift Info</span>
          </h3>

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Shift Code */}
              <div>
                <label htmlFor={`${id}-code`} className="block text-xs font-bold text-gray-700 dark:text-slate-300 mb-1.5">
                  Shift Code <span className="text-rose-500">*</span>
                </label>
                <input
                  id={`${id}-code`}
                  type="text"
                  required
                  placeholder="e.g. FAI1, 1704, 2005"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-gray-800 dark:text-slate-200 focus:bg-white focus:outline-none focus:border-[#253C7D]"
                />
              </div>

              {/* Shift Color */}
              <div>
                <label htmlFor={`${id}-color`} className="block text-xs font-bold text-gray-700 dark:text-slate-300 mb-1.5">
                  Shift Color <span className="text-rose-500">*</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id={`${id}-color`}
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="w-12 h-9 p-0.5 rounded-xl border border-gray-200 dark:border-slate-700 cursor-pointer bg-white dark:bg-slate-800"
                  />
                  <input
                    aria-label="Shift color hex value"
                    type="text"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="flex-1 px-3.5 py-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold text-gray-800 dark:text-slate-200 focus:bg-white focus:outline-none focus:border-[#253C7D]"
                  />
                </div>
              </div>
            </div>

            {/* Shift Name */}
            <div>
              <label htmlFor={`${id}-name`} className="block text-xs font-bold text-gray-700 dark:text-slate-300 mb-1.5">
                Shift Name <span className="text-rose-500">*</span>
              </label>
              <input
                id={`${id}-name`}
                type="text"
                required
                placeholder="e.g. 07:00AM - 11:00PM & 06:30PM - 10:30PM"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-gray-800 dark:text-slate-200 focus:bg-white focus:outline-none focus:border-[#253C7D]"
              />
            </div>

            {/* Checkboxes: Must Mark Check In & Out */}
            <div className="flex items-center gap-6 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-gray-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={mustCheckIn}
                  onChange={(e) => setMustCheckIn(e.target.checked)}
                  className="rounded border-gray-300 text-[#253C7D] focus:ring-[#253C7D] cursor-pointer"
                />
                <span>Must Mark Check In</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-bold text-gray-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={mustCheckOut}
                  onChange={(e) => setMustCheckOut(e.target.checked)}
                  className="rounded border-gray-300 text-[#253C7D] focus:ring-[#253C7D] cursor-pointer"
                />
                <span>Must Mark Check Out</span>
              </label>
            </div>
          </div>
        </div>

  );
}
