import { useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/components/ui/dialog";
import { Field } from "../../../training/components/form/Field";
import { buttonClass, describedBy, inputClass, modalClass, primaryButtonClass } from "../../../training/components/form/formShared";
import { BookRoomExtras } from "./BookRoomExtras";
import { useBookRoom, type BookRoomOptions } from "./useBookRoom";

/** Book a room, or edit your own pending booking. Mount it to open it. */
export function BookRoomModal(props: BookRoomOptions) {
  const $ui = useUiText();
  const form = useBookRoom(props);
  const { values, set, room, day } = form;
  const [titleLeft, setTitleLeft] = useState(false);
  // There is no Radix trigger, so focus is returned to the opener by hand.
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  const titleError = titleLeft && !values.title.trim() ? "Enter what the meeting is for." : undefined;
  const endError = form.timeMessage?.startsWith("End time") ? form.timeMessage : undefined;
  const dateError = endError ? undefined : form.timeMessage ?? undefined;
  const error = form.locked ? "Approved reservations cannot be edited." : form.serverError;

  return (
    <Dialog open onOpenChange={(open) => { if (!open) void form.requestClose(); }}>
      <DialogContent className={`${modalClass} !max-w-[520px]`} onCloseAutoFocus={(event) => { event.preventDefault(); opener?.focus(); }}>
        <DialogTitle className="pr-12 text-xl font-bold">{$ui(props.editing ? "Edit booking" : "Book a room")}</DialogTitle>
        <DialogDescription className="mb-4 mt-1">{$ui("This booking needs approval.")}</DialogDescription>
        <form noValidate onSubmit={(event) => { event.preventDefault(); void form.submit(); }}>
          <fieldset disabled={form.saving} className="min-w-0 space-y-4">
            <Field id="book-title" label="What is it for?" required error={titleError}>
              <input {...describedBy("book-title", titleError)} className={inputClass} required value={values.title}
                onChange={(e) => set({ title: e.target.value })} onBlur={() => setTitleLeft(true)} />
            </Field>
            <Field id="book-room" label="Room">
              <select id="book-room" className={inputClass} value={values.room_id} onChange={(e) => set({ room_id: e.target.value })}>
                {props.rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </Field>
            <Field id="book-date" label="Date" error={dateError}>
              <input {...describedBy("book-date", dateError)} type="date" className={inputClass} min={form.today}
                value={values.date} onChange={(e) => set({ date: e.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field id="book-start" label="Starts">
                <input id="book-start" type="time" className={inputClass} value={values.start_time} onChange={(e) => form.setStart(e.target.value)} />
              </Field>
              <Field id="book-end" label="Ends" error={endError}>
                <input {...describedBy("book-end", endError)} type="time" className={inputClass} value={values.end_time} onChange={(e) => set({ end_time: e.target.value })} />
              </Field>
            </div>
            <div aria-live="polite" className="text-sm font-semibold">
              {day.checking && <p className="text-muted-foreground">{$ui("Checking availability...")}</p>}
              {day.failed && (
                <p className="flex flex-wrap items-center gap-2 text-[#B3204F]">
                  {$ui("Could not check availability.")}
                  <button type="button" className={buttonClass} onClick={day.refetch}>{$ui("Try again")}</button>
                </p>
              )}
              {form.available && room && (form.clash
                ? <p className="text-[#B3204F]">{$ui("{{value0}} is already booked in this time. Choose another time or room.", { value0: room.name })}</p>
                : <p className="rounded-[10px] bg-[#E3F3EA] px-3 py-2 text-[#14532F]">{$ui("{{value0}} is free from {{value1}} to {{value2}}.", { value0: room.name, value1: values.start_time, value2: values.end_time })}</p>)}
            </div>
            <Field id="book-attendees" label="Attendees" error={form.capacityError}>
              <input {...describedBy("book-attendees", form.capacityError)} type="number" min={1} inputMode="numeric" className={inputClass}
                value={values.attendees_count || ""} onChange={(e) => set({ attendees_count: Math.max(0, Math.floor(Number(e.target.value))) })} />
            </Field>
            <BookRoomExtras values={values} set={set} />
          </fieldset>
          {error && <p role="alert" className="mt-4 text-sm font-semibold text-[#B3204F]">{$ui(error)}</p>}
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" className={buttonClass} disabled={form.saving} onClick={() => void form.requestClose()}>{$ui("Cancel")}</button>
            <button type="submit" className={primaryButtonClass} disabled={form.saving || !form.ready}>
              {$ui(form.saving ? "Saving..." : props.editing ? "Save changes" : "Book room")}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
