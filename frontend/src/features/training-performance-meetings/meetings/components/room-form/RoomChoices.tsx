import { useUiText } from "@/hooks/useUiText";
import { AMENITY_ITEMS } from "../../constants";
import { isHexColor, sameColor, type Room } from "./roomFormModel";
import { roomColors } from "./roomColors";
import type { RoomForm } from "./useRoomForm";

export const legendClass = "mb-1 text-sm font-semibold text-foreground";
export const errorClass = "text-xs font-semibold text-[#B3204F]";

/** Equipment chips and the schedule color. */
export function RoomChoices({ form, room }: { form: RoomForm; room: Room | null }) {
  const $ui = useUiText();
  const { values, update, errors } = form;
  const known = AMENITY_ITEMS.map((item) => item.label);
  const amenities = [...known, ...(room?.amenities ?? []).filter((name) => !known.includes(name))];
  const current = room?.color;
  const colors: Array<{ value: string; name: string }> = [...roomColors];
  if (isHexColor(current) && !colors.some((color) => sameColor(color.value, current))) {
    colors.push({ value: current, name: "Current color" });
  }
  const toggle = (name: string) => update({
    amenities: values.amenities.includes(name) ? values.amenities.filter((item) => item !== name) : [...values.amenities, name],
  });

  return (
    <>
      <fieldset className="min-w-0">
        <legend className={legendClass}>{$ui("What is in the room?")}</legend>
        <div className="flex flex-wrap gap-2">
          {amenities.map((name) => {
            const pressed = values.amenities.includes(name);
            return (
              <button key={name} type="button" aria-pressed={pressed} onClick={() => toggle(name)}
                className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F57DA] ${pressed ? "border-[#2F57DA] bg-[#2F57DA] font-semibold text-white" : "border-[#C3CADD] text-foreground dark:border-slate-700"}`}>
                {pressed && <i className="ri-check-line" aria-hidden="true" />}
                {$ui(name)}
              </button>
            );
          })}
        </div>
        {errors.amenities && <p role="alert" className={errorClass}>{$ui(errors.amenities)}</p>}
      </fieldset>
      <fieldset className="min-w-0">
        <legend className={legendClass}>{$ui("Color in the schedule")}</legend>
        <div className="flex flex-wrap gap-2">
          {colors.map((color) => (
            <label key={color.value} title={$ui(color.name)} className="relative flex cursor-pointer">
              <input type="radio" name="room-color" className="peer sr-only" aria-label={$ui(color.name)}
                checked={sameColor(values.color, color.value)} onChange={() => update({ color: color.value })} />
              <span aria-hidden="true" style={{ backgroundColor: color.value }}
                className="flex h-11 w-11 items-center justify-center rounded-full text-transparent ring-offset-2 ring-offset-background peer-checked:text-white peer-checked:ring-2 peer-checked:ring-[#161B2E] peer-focus-visible:ring-4 peer-focus-visible:ring-[#2F57DA] dark:peer-checked:ring-white">
                <i className="ri-check-line text-xl" />
              </span>
            </label>
          ))}
        </div>
        {errors.color && <p role="alert" className={errorClass}>{$ui(errors.color)}</p>}
      </fieldset>
    </>
  );
}
