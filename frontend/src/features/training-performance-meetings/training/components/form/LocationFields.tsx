import { useUiText } from "@/hooks/useUiText";
import type { LocationType } from "../../api/types";
import { Field } from "./Field";
import { describedBy, inputClass, LOCATION_LABELS } from "./formShared";
import type { CourseForm } from "./useCourseForm";

export function LocationFields({ form }: { form: CourseForm }) {
  const $ui = useUiText();
  const { values, errors, update, rooms, roomsError, conflict } = form;
  return (
    <div className="space-y-3">
      <fieldset>
        <legend className="mb-1 text-sm font-semibold text-foreground">
          {$ui("Where it happens")}<span aria-hidden="true" className="text-[#B3204F]"> *</span>
        </legend>
        <div className="grid grid-cols-3 gap-1 rounded-[12px] border border-[#C3CADD] p-1 dark:border-slate-700">
          {(Object.keys(LOCATION_LABELS) as LocationType[]).map((type) => (
            <label key={type} className="relative cursor-pointer">
              <input type="radio" name="course-location-type" className="peer sr-only"
                checked={values.locationType === type} onChange={() => update({ locationType: type })} />
              <span className="flex min-h-11 items-center justify-center rounded-[10px] px-2 text-center text-sm font-semibold text-muted-foreground peer-checked:bg-[#2F57DA] peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-[#2F57DA] peer-focus-visible:ring-offset-2">
                {$ui(LOCATION_LABELS[type])}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {values.locationType === "room" && (
        <Field id="course-room" label="Meeting room" required error={errors.roomId || roomsError}>
          <select className={inputClass} {...describedBy("course-room", errors.roomId || roomsError)}
            value={values.roomId} onChange={(e) => update({ roomId: e.target.value })}>
            <option value="">{$ui("Choose a meeting room")}</option>
            {rooms.map((room) => <option key={room.id} value={room.id}>{room.name}</option>)}
          </select>
          {conflict && (
            <p role="alert" className="text-xs font-semibold text-[#B3204F]">
              {$ui("This room is taken {{value0}} to {{value1}}: {{value2}}. Choose another room or time.", {
                value0: conflict.start_time.slice(0, 5), value1: conflict.end_time.slice(0, 5), value2: conflict.title,
              })}
            </p>
          )}
        </Field>
      )}
      {values.locationType === "online" && (
        <Field id="course-url" label="Meeting link" required error={errors.location}>
          <input type="url" className={inputClass} {...describedBy("course-url", errors.location)} maxLength={2000}
            placeholder="https://" value={values.url} onChange={(e) => update({ url: e.target.value })} />
        </Field>
      )}
      {values.locationType === "offsite" && (
        <Field id="course-address" label="Address" required error={errors.location}>
          <input className={inputClass} {...describedBy("course-address", errors.location)} maxLength={2000}
            value={values.address} onChange={(e) => update({ address: e.target.value })} />
        </Field>
      )}
    </div>
  );
}
