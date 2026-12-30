import { useUiText } from "@/hooks/useUiText";
import type { CourseCategory } from "../../api/types";
import { CATEGORY_STYLES } from "../catalog/categories";
import { COMPANY_WIDE } from "./courseFormModel";
import { Field } from "./Field";
import { describedBy, inputClass } from "./formShared";
import { LocationFields } from "./LocationFields";
import { ScheduleFields } from "./ScheduleFields";
import type { CourseForm } from "./useCourseForm";

interface CourseFieldsProps {
  form: CourseForm;
  branches: Array<{ id: string; name: string }>;
  canCompanyWide: boolean;
}

export function CourseFields({ form, branches, canCompanyWide }: CourseFieldsProps) {
  const $ui = useUiText();
  const { values, errors, update } = form;
  return (
    <div className="min-w-0 space-y-4">
      <Field id="course-title" label="Title" required error={errors.title}>
        <input className={inputClass} {...describedBy("course-title", errors.title)} required maxLength={200}
          value={values.title} onChange={(e) => update({ title: e.target.value })} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="course-category" label="Category" error={errors.category}>
          <select className={inputClass} {...describedBy("course-category", errors.category)}
            value={values.category} onChange={(e) => update({ category: e.target.value as CourseCategory })}>
            {Object.keys(CATEGORY_STYLES).map((category) => <option key={category} value={category}>{$ui(category)}</option>)}
          </select>
        </Field>
        <Field id="course-branch" label="Open to" required error={errors.branch}>
          <select className={inputClass} {...describedBy("course-branch", errors.branch)}
            value={values.branch} onChange={(e) => update({ branch: e.target.value, roomId: "" })}>
            <option value="" disabled>{$ui("Choose a branch")}</option>
            {canCompanyWide && <option value={COMPANY_WIDE}>{$ui("Company-wide")}</option>}
            {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
          </select>
        </Field>
      </div>
      <ScheduleFields form={form} />
      <LocationFields form={form} />
      <Field id="course-instructor" label="Instructor (optional)" error={errors.instructor}>
        <input className={inputClass} {...describedBy("course-instructor", errors.instructor)} maxLength={200}
          value={values.instructor} onChange={(e) => update({ instructor: e.target.value })} />
      </Field>
      <Field id="course-description" label="Description and syllabus (optional)" error={errors.description}>
        <textarea className={`${inputClass} !h-28 py-2`} {...describedBy("course-description", errors.description)}
          maxLength={20000} value={values.description} onChange={(e) => update({ description: e.target.value })} />
      </Field>
      <Field id="course-finish-by" label="Finish by (optional)" error={errors.finishBy}>
        <input type="date" className={inputClass} {...describedBy("course-finish-by", errors.finishBy)}
          value={values.finishBy} onChange={(e) => update({ finishBy: e.target.value })} />
      </Field>
    </div>
  );
}
