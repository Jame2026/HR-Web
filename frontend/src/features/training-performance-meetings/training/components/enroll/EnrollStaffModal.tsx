import { useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { Dialog, DialogContent, DialogTitle } from "@/shared/components/ui/dialog";
import { Field } from "../form/Field";
import { buttonClass, inputClass, primaryButtonClass } from "../form/formShared";
import { LoadError } from "./LoadError";
import { StaffPicker } from "./StaffPicker";
import { useEnrollStaff, type EnrollStaffProps } from "./useEnrollStaff";

/** Enroll staff in a course. Mount it to open it. */
export function EnrollStaffModal(props: EnrollStaffProps) {
  const $ui = useUiText();
  const form = useEnrollStaff(props);
  // There is no Radix trigger, so focus is returned to the opener by hand.
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  const { catalog } = form;

  return (
    <Dialog open onOpenChange={(open) => { if (!open) void form.requestClose(); }}>
      <DialogContent
        aria-describedby={undefined}
        className="block w-[calc(100%-1rem)] max-w-[620px] rounded-[22px] p-4 sm:p-6 [&>button:last-child]:flex [&>button:last-child]:h-11 [&>button:last-child]:w-11 [&>button:last-child]:items-center [&>button:last-child]:justify-center"
        onCloseAutoFocus={(event) => { event.preventDefault(); opener?.focus(); }}
      >
        <DialogTitle className="mb-4 pr-12 text-xl font-bold">{$ui("Enroll staff")}</DialogTitle>
        <form noValidate onSubmit={(event) => { event.preventDefault(); void form.submit(); }}>
          <fieldset disabled={form.saving} className="min-w-0 space-y-4">
            {catalog.error ? (
              <LoadError message="Could not load courses." onRetry={catalog.retry} />
            ) : (
              <>
                <Field id="enroll-course" label="Course">
                  <select id="enroll-course" className={inputClass} value={form.courseId} disabled={catalog.loading} onChange={(e) => form.chooseCourse(e.target.value)}>
                    <option value="" disabled>
                      {$ui(catalog.loading ? "Loading courses..." : catalog.data?.length ? "Choose a course" : "No courses yet.")}
                    </option>
                    {catalog.data?.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}
                  </select>
                </Field>
                <Field id="enroll-finish-by" label="Finish by (optional)">
                  <input id="enroll-finish-by" type="date" className={inputClass} value={form.finishBy} disabled={!form.course} onChange={(e) => form.setFinishBy(e.target.value)} />
                </Field>
                <StaffPicker form={form} />
              </>
            )}
          </fieldset>
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" className={buttonClass} disabled={form.saving} onClick={() => void form.requestClose()}>
              {$ui("Cancel")}
            </button>
            <button type="submit" className={primaryButtonClass} disabled={form.saving || !form.course || form.selected.size === 0}>
              {form.saving ? $ui("Saving...") : $ui("Enroll {{value0}} staff", { value0: form.selected.size })}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
