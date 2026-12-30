import { useEffect, useRef, useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/components/ui/dialog";
import { CoverField } from "../../../training/components/form/CoverField";
import { buttonClass, modalClass, primaryButtonClass } from "../../../training/components/form/formShared";
import { RoomFields } from "./RoomFields";
import { RoomPreview } from "./RoomPreview";
import { useRoomForm, type RoomFormOptions } from "./useRoomForm";

interface RoomFormModalProps extends RoomFormOptions {
  canCompanyWide: boolean;
}

const PHOTO_TEXT = {
  upload: "Upload photo", change: "Change photo", remove: "Remove photo",
  input: "Room photo (optional)", hint: "JPG, PNG or WebP, up to 5 MB",
};

/** Add and Edit meeting room. Mount it to open it. */
export function RoomFormModal({ canCompanyWide, ...options }: RoomFormModalProps) {
  const $ui = useUiText();
  const form = useRoomForm(options);
  // There is no Radix trigger, so focus is returned to the opener by hand.
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  const { room, branches } = options;
  const formElement = useRef<HTMLFormElement>(null);
  const invalid = Object.keys(form.errors).length > 0;

  // The dialog scrolls, so a field with an error can be out of sight.
  useEffect(() => {
    if (form.refused) formElement.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [form.refused]);

  return (
    <Dialog open onOpenChange={(open) => { if (!open) void form.requestClose(); }}>
      <DialogContent className={modalClass} onCloseAutoFocus={(event) => { event.preventDefault(); opener?.focus(); }}>
        <DialogTitle className="pr-12 text-xl font-bold">{$ui(room ? "Edit meeting room" : "Add a meeting room")}</DialogTitle>
        <DialogDescription className="mb-4 mt-1">{$ui("Fields marked * are required.")}</DialogDescription>
        <form ref={formElement} noValidate onSubmit={(event) => { event.preventDefault(); void form.submit(); }}>
          <fieldset disabled={form.saving} className="grid min-w-0 gap-6 md:grid-cols-[minmax(0,1fr)_340px]">
            <div className="min-w-0 space-y-4">
              <RoomFields form={form} room={room} branches={branches} canCompanyWide={canCompanyWide} />
              <div>
                <p className="mb-1 text-sm font-semibold text-foreground">{$ui("Room photo (optional)")}</p>
                <CoverField cover={form.photo} text={PHOTO_TEXT} />
              </div>
            </div>
            <RoomPreview form={form} branches={branches} />
          </fieldset>
          {form.formError && <p role="alert" className="mt-4 text-sm font-semibold text-[#B3204F]">{$ui(form.formError)}</p>}
          {!form.formError && invalid && <p role="alert" className="mt-4 text-sm font-semibold text-[#B3204F]">{$ui("Check the highlighted fields.")}</p>}
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" className={buttonClass} disabled={form.saving} onClick={() => void form.requestClose()}>
              {$ui("Cancel")}
            </button>
            <button type="submit" className={primaryButtonClass} disabled={form.saving}>
              {$ui(form.saving ? "Saving..." : form.exists ? "Save changes" : "Add room")}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
