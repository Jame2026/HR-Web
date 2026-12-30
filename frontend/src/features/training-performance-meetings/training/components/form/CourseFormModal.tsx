import { useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/components/ui/dialog";
import { CourseFields } from "./CourseFields";
import { CoursePreview } from "./CoursePreview";
import { buttonClass, modalClass, primaryButtonClass } from "./formShared";
import { useCourseForm, type CourseFormProps } from "./useCourseForm";

interface CourseFormModalProps extends CourseFormProps {
  branches: Array<{ id: string; name: string }>;
  canCompanyWide: boolean;
}

/** New and Edit course. Mount it to open it. */
export function CourseFormModal({ branches, canCompanyWide, ...props }: CourseFormModalProps) {
  const $ui = useUiText();
  const form = useCourseForm(props);
  // There is no Radix trigger, so focus is returned to the opener by hand.
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  const blocked = form.values.locationType === "room" && !!form.conflict;

  return (
    <Dialog open onOpenChange={(open) => { if (!open) void form.requestClose(); }}>
      <DialogContent
        className={modalClass}
        onCloseAutoFocus={(event) => { event.preventDefault(); opener?.focus(); }}
      >
        <DialogTitle className="pr-12 text-xl font-bold">{$ui(props.courseId ? "Edit course" : "New course")}</DialogTitle>
        <DialogDescription className="mb-4 mt-1">{$ui("Fields marked * are required.")}</DialogDescription>
        {form.loading ? (
          <p role="status" className="py-16 text-center text-sm text-muted-foreground">{$ui("Loading course...")}</p>
        ) : form.loadError ? (
          <p role="alert" className="py-16 text-center text-sm font-semibold text-[#B3204F]">{$ui(form.loadError)}</p>
        ) : (
          <form noValidate onSubmit={(event) => { event.preventDefault(); void form.submit(); }}>
            <fieldset disabled={form.saving} className="grid min-w-0 gap-6 md:grid-cols-[minmax(0,1fr)_340px]">
              <CourseFields form={form} branches={branches} canCompanyWide={canCompanyWide} />
              <CoursePreview form={form} branches={branches} />
            </fieldset>
            {form.formError && <p role="alert" className="mt-4 text-sm font-semibold text-[#B3204F]">{$ui(form.formError)}</p>}
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" className={buttonClass} disabled={form.saving} onClick={() => void form.requestClose()}>
                {$ui("Cancel")}
              </button>
              <button type="submit" className={primaryButtonClass} disabled={form.saving || blocked}>
                {$ui(form.saving ? "Saving..." : form.exists ? "Save changes" : "Create course")}
              </button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
