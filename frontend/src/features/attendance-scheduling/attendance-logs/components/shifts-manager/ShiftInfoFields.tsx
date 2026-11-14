import { useUiText as useAppUiText } from "@/hooks/useUiText";
interface Props {
  id: string; code: string; setCode: (value: string) => void;
  color: string; setColor: (value: string) => void; name: string; setName: (value: string) => void;
  mustCheckIn: boolean; setMustCheckIn: (value: boolean) => void;
  mustCheckOut: boolean; setMustCheckOut: (value: boolean) => void;
}

export function ShiftInfoFields({ id, code, setCode, color, setColor, name, setName, mustCheckIn, setMustCheckIn, mustCheckOut, setMustCheckOut }: Readonly<Props>) {
  const $ui = useAppUiText();
  return (
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-border shadow-2xs space-y-4">
          <h3 className="text-xs font-bold text-foreground uppercase tracking-wider pb-3 border-b border-border flex items-center gap-2">
            <i className="ri-information-line text-base text-primary dark:text-sky-400" />
            <span>{$ui("Shift Info")}</span>
          </h3>

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Shift Code */}
              <div>
                <label htmlFor={`${id}-code`} className="block text-xs font-bold text-foreground mb-1.5">{$ui("Shift Code")}<span className="text-rose-500">*</span>
                </label>
                <input
                  id={`${id}-code`}
                  type="text"
                  required
                  placeholder={$ui("e.g. FAI1, 1704, 2005")}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs font-semibold text-foreground focus:bg-white focus:outline-none focus:border-primary"
                />
              </div>

              {/* Shift Color */}
              <div>
                <label htmlFor={`${id}-color`} className="block text-xs font-bold text-foreground mb-1.5">{$ui("Shift Color")}<span className="text-rose-500">*</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id={`${id}-color`}
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="w-12 h-9 p-0.5 rounded-xl border border-border cursor-pointer bg-white"
                  />
                  <input
                    aria-label={$ui("Shift color hex value")}
                    type="text"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="flex-1 px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs font-mono font-bold text-foreground focus:bg-white focus:outline-none focus:border-primary"
                  />
                </div>
              </div>
            </div>

            {/* Shift Name */}
            <div>
              <label htmlFor={`${id}-name`} className="block text-xs font-bold text-foreground mb-1.5">{$ui("Shift Name")}<span className="text-rose-500">*</span>
              </label>
              <input
                id={`${id}-name`}
                type="text"
                required
                placeholder={$ui("e.g. 07:00AM - 11:00PM & 06:30PM - 10:30PM")}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs font-semibold text-foreground focus:bg-white focus:outline-none focus:border-primary"
              />
            </div>

            {/* Checkboxes: Must Mark Check In & Out */}
            <div className="flex items-center gap-6 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={mustCheckIn}
                  onChange={(e) => setMustCheckIn(e.target.checked)}
                  className="rounded border-input text-primary focus:ring-primary cursor-pointer"
                />
                <span>{$ui("Must Mark Check In")}</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-bold text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={mustCheckOut}
                  onChange={(e) => setMustCheckOut(e.target.checked)}
                  className="rounded border-input text-primary focus:ring-primary cursor-pointer"
                />
                <span>{$ui("Must Mark Check Out")}</span>
              </label>
            </div>
          </div>
        </div>

  );
}
