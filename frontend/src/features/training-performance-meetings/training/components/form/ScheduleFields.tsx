import { useUiText } from "@/hooks/useUiText";
import { todayIso } from "../catalog/dates";
import { durationMinutes } from "./courseFormModel";
import { Field } from "./Field";
import { describedBy, inputClass, useDurationText } from "./formShared";
import type { CourseForm } from "./useCourseForm";

export function ScheduleFields({ form }: { form: CourseForm }) {
  const $ui = useUiText();
  const durationText = useDurationText();
  const { values, errors, update } = form;
  const duration = durationText(durationMinutes(values));
  return (
    <div className="space-y-1">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field id="course-date" label="Date" required error={errors.date}>
          <input type="date" className={inputClass} {...describedBy("course-date", errors.date)} required
            min={todayIso()} value={values.date} onChange={(e) => update({ date: e.target.value })} />
        </Field>
        <Field id="course-start" label="Starts" required error={errors.startTime}>
          <input type="time" className={inputClass} {...describedBy("course-start", errors.startTime)} required
            value={values.startTime} onChange={(e) => update({ startTime: e.target.value })} />
        </Field>
        <Field id="course-end" label="Ends" required error={errors.endTime}>
          <input type="time" className={inputClass} {...describedBy("course-end", errors.endTime)} required
            value={values.endTime} onChange={(e) => update({ endTime: e.target.value })} />
        </Field>
      </div>
      {duration && <p className="text-xs text-muted-foreground">{$ui("Duration: {{value0}}", { value0: duration })}</p>}
    </div>
  );
}
