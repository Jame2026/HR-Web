import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { confirmAction } from "@/shared/components/ui/confirmation";
import { memo, useEffect, useId, useRef, useState, type SubmitEvent } from "react";
import type { ManagedShift } from "./types";
import { ShiftInfoFields } from "./ShiftInfoFields";
import { ShiftGraceFields } from "./ShiftGraceFields";
import { ShiftTimeTable } from "./ShiftTimeTable";
import { ShiftPreview } from "./ShiftPreview";
import { initialShiftValues, toManagedShift, validateShift, type ShiftFormValues } from "./shiftRules";
import { cardClass, errorClass, focusRing, headingClass, inputClass, mutedClass, outlineButtonClass, primaryButtonClass } from "./shiftStyles";

interface CreateShiftManagerFormProps {
  initialData?: ManagedShift | null;
  onBack: () => void;
  onSave: (shift: ManagedShift) => Promise<void>;
}

export const CreateShiftManagerForm = memo(function CreateShiftManagerForm({
  initialData,
  onBack,
  onSave,
}: Readonly<CreateShiftManagerFormProps>) {
  const $ui = useAppUiText();
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const savingRef = useRef(false);

  const [initialValues] = useState(() => initialShiftValues(initialData));
  const [values, setValues] = useState(initialValues);
  const [submitted, setSubmitted] = useState(false);
  const [rejectedAttempts, setRejectedAttempts] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const errors = validateShift(values);
  const dirty = JSON.stringify(values) !== JSON.stringify(initialValues);
  const update = (patch: Partial<ShiftFormValues>) => setValues((current) => ({ ...current, ...patch }));
  const confirmLoss = async () => !dirty || confirmAction($ui("Discard unsaved changes?"));

  useEffect(() => {
    if (rejectedAttempts) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [rejectedAttempts]);

  // With nothing to reset, Discard leaves the page so the click always has a visible result.
  const handleDiscard = async () => {
    if (!dirty) {
      onBack();
      return;
    }
    if (!await confirmLoss()) return;
    setValues(initialValues);
    setSubmitted(false);
    setSaveError("");
  };

  const handleBack = async () => {
    if (await confirmLoss()) onBack();
  };

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (savingRef.current) return;
    setSubmitted(true);
    setSaveError("");
    if (Object.values(errors).some(Boolean)) {
      setRejectedAttempts((count) => count + 1);
      return;
    }
    savingRef.current = true;
    setSaving(true);
    try {
      await onSave(toManagedShift(values, initialData?.id || `shift-${Date.now()}`));
    } catch (error) {
      setSaveError(error instanceof Error && error.message ? error.message : $ui("Could not save the shift."));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="attendance-hub min-h-screen space-y-6 bg-[#F7F9FC] p-3 font-sans sm:p-4 lg:p-5">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <nav className={`flex items-center gap-1.5 text-sm ${mutedClass}`}>
            <span>{$ui("Time & Attendance")}</span>
            <span aria-hidden="true">/</span>
            <button type="button" disabled={saving} onClick={handleBack} className={`min-h-[44px] cursor-pointer hover:underline ${focusRing}`}>
              {$ui("Shifts")}
            </button>
          </nav>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#111827] sm:text-3xl dark:text-foreground">
            {initialData ? $ui("Edit Shift") : $ui("Create shift")}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <button type="button" disabled={saving} onClick={handleDiscard} className={outlineButtonClass}>{$ui("Discard")}</button>
          <button type="submit" form={`${id}-form`} disabled={saving} className={primaryButtonClass}>
            {saving && <i className="ri-loader-4-line animate-spin" aria-hidden="true" />}
            {saving ? $ui("Saving...") : $ui("Save shift")}
          </button>
        </div>
      </header>

      {saveError && <p role="alert" className={errorClass}>{saveError}</p>}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,7fr)_minmax(320px,3fr)]">
        <form ref={formRef} id={`${id}-form`} noValidate onSubmit={handleSubmit} className="min-w-0">
          <fieldset disabled={saving} className="min-w-0 space-y-6">
          <ShiftInfoFields
            id={id}
            values={values}
            invalid={{ code: submitted && errors.code, name: submitted && errors.name, color: submitted && errors.color }}
            onChange={update}
          />
          <ShiftTimeTable id={id} values={values} overlap={errors.overlap} zeroHours={errors.zeroHours} breakTime={errors.breakTime} onChange={update} />
          <ShiftGraceFields id={id} values={values} onChange={update} />
          <section className={`${cardClass} space-y-3`}>
            <h2 className={headingClass}><label htmlFor={`${id}-remark`}>{$ui("Remark")}</label></h2>
            <textarea
              id={`${id}-remark`}
              rows={3}
              value={values.remark}
              onChange={(e) => update({ remark: e.target.value })}
              placeholder={$ui("Optional note for other admins")}
              className={`${inputClass} !h-auto resize-y py-3`}
            />
          </section>
          </fieldset>
        </form>
        <ShiftPreview values={values} />
      </div>
    </div>
  );
});
