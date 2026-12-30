import { useUiText } from "@/hooks/useUiText";
import { Field } from "../../../training/components/form/Field";
import { describedBy, inputClass } from "../../../training/components/form/formShared";
import type { Room, RoomBranch } from "./roomFormModel";
import type { RoomForm } from "./useRoomForm";
import { errorClass, legendClass, RoomChoices } from "./RoomChoices";

const FLOORS = Array.from({ length: 10 }, (_, index) => index + 1);
const stepClass = "h-[46px] w-[46px] shrink-0 rounded-[10px] border border-[#C3CADD] text-xl font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F57DA] disabled:opacity-50 dark:border-slate-700";

interface RoomFieldsProps {
  form: RoomForm;
  room: Room | null;
  branches: RoomBranch[];
  canCompanyWide: boolean;
}

export function RoomFields({ form, room, branches, canCompanyWide }: RoomFieldsProps) {
  const $ui = useUiText();
  const { values, update, errors } = form;
  const seats = Number(values.capacity) || 0;
  // The room's own branch stays selectable even when it is not in the list.
  const options = room?.branch_id && !branches.some((branch) => branch.id === room.branch_id)
    ? [...branches, { id: room.branch_id, name: room.branches?.name ?? room.branch_name ?? $ui("Current branch") }]
    : branches;
  const floors = room?.floor != null && !FLOORS.includes(room.floor) ? [room.floor, ...FLOORS] : FLOORS;
  const scopes = [
    ...(canCompanyWide || room?.booking_scope === "company" ? [{ value: "company" as const, label: "Everyone in the company" }] : []),
    { value: "branch" as const, label: "Only this branch" },
  ];

  return (
    <div className="min-w-0 space-y-4">
      <Field id="room-name" label="Room name" required error={errors.name}>
        <input {...describedBy("room-name", errors.name)} className={inputClass} required value={values.name}
          onChange={(e) => update({ name: e.target.value })} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_120px]">
        <Field id="room-branch" label="Where is it?" required error={errors.branch}>
          <select {...describedBy("room-branch", errors.branch)} className={inputClass} required value={values.branch}
            onChange={(e) => update({ branch: e.target.value })}>
            <option value="">{$ui("Choose a branch")}</option>
            {options.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
          </select>
        </Field>
        <Field id="room-floor" label="Floor" error={errors.floor}>
          <select {...describedBy("room-floor", errors.floor)} className={inputClass} value={values.floor}
            onChange={(e) => update({ floor: Number(e.target.value) })}>
            {floors.map((floor) => <option key={floor} value={floor}>{floor}</option>)}
          </select>
        </Field>
      </div>
      <fieldset className="min-w-0">
        <legend className={legendClass}>{$ui("Who can book it?")}</legend>
        <div className="flex flex-wrap gap-2">
          {scopes.map((scope) => (
            <label key={scope.value} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-[11px] border border-[#C3CADD] px-3 text-sm has-[:checked]:border-[#2F57DA] has-[:checked]:ring-1 has-[:checked]:ring-[#2F57DA] dark:border-slate-700">
              <input type="radio" name="room-scope" className="h-4 w-4 accent-[#2F57DA]" checked={values.scope === scope.value}
                onChange={() => update({ scope: scope.value })} />
              {$ui(scope.label)}
            </label>
          ))}
        </div>
        {errors.scope && <p role="alert" className={errorClass}>{$ui(errors.scope)}</p>}
      </fieldset>
      <Field id="room-seats" label="Seats" required error={errors.capacity}>
        <div className="flex items-center gap-2">
          <button type="button" className={stepClass} aria-label={$ui("Remove a seat")} disabled={seats <= 1}
            onClick={() => update({ capacity: String(Math.max(1, Math.floor(seats) - 1)) })}>-</button>
          <input {...describedBy("room-seats", errors.capacity)} type="number" inputMode="numeric" min={1} step={1} required
            className={`${inputClass} !w-24 text-center`} value={values.capacity} onChange={(e) => update({ capacity: e.target.value })} />
          <button type="button" className={stepClass} aria-label={$ui("Add a seat")}
            onClick={() => update({ capacity: String(Math.max(1, Math.floor(seats) + 1)) })}>+</button>
        </div>
      </Field>
      <RoomChoices form={form} room={room} />
    </div>
  );
}
