import { RefreshmentsSelectDropdown } from "../modals/RefreshmentsSelectDropdown";
import { RequirementsSelectDropdown } from "../modals/RequirementsSelectDropdown";
import type { BookRoomValues } from "./bookRoomModel";

interface BookRoomExtrasProps {
  values: BookRoomValues;
  set: (patch: Partial<BookRoomValues>) => void;
}

const toggle = (list: string[], item: string) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

/** Equipment and refreshment selectors, sized to the modal's 46px inputs and 44px buttons. */
export function BookRoomExtras({ values, set }: BookRoomExtrasProps) {
  return (
    <div className="space-y-4 [&_button]:min-h-11 [&_input[type=text]]:h-[46px]">
      <RequirementsSelectDropdown
        selectedRequirements={values.selected_requirements}
        onToggleRequirement={(label) => set({ selected_requirements: toggle(values.selected_requirements, label) })}
        onSetRequirements={(selected_requirements) => set({ selected_requirements })}
        customReq={values.custom_requirements}
        setCustomReq={(custom_requirements) => set({ custom_requirements })}
      />
      <RefreshmentsSelectDropdown
        selectedRefreshments={values.selected_refreshments}
        onToggleRefreshment={(label) => set({ selected_refreshments: toggle(values.selected_refreshments, label) })}
        onSetRefreshments={(selected_refreshments) => set({ selected_refreshments })}
        customRef={values.custom_refreshments}
        setCustomRef={(custom_refreshments) => set({ custom_refreshments })}
      />
    </div>
  );
}
