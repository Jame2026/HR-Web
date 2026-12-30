import { useUiText } from "@/hooks/useUiText";
import { buttonClass, primaryButtonClass } from "../../training/components/form/formShared";

const panel = "flex flex-col items-center gap-2 rounded-2xl border border-border bg-white p-8 text-center";

export function RoomsLoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const $ui = useUiText();
  return (
    <div role="alert" className={panel}>
      <p className="text-sm font-semibold text-foreground">{$ui(message)}</p>
      <button type="button" className={buttonClass} onClick={onRetry}>{$ui("Retry")}</button>
    </div>
  );
}

/** Shown only after rooms loaded successfully and there are none. */
export function NoRoomsState({ onAddRoom }: { onAddRoom?: () => void }) {
  const $ui = useUiText();
  return (
    <div className={panel}>
      <i className="ri-door-open-line text-3xl text-muted-foreground" aria-hidden="true" />
      <h2 className="text-base font-bold text-foreground">{$ui("Add your first meeting room")}</h2>
      <p className="text-sm text-muted-foreground">{$ui("Staff can see the schedule and book once a room exists.")}</p>
      {onAddRoom ? (
        <button type="button" className={primaryButtonClass} onClick={onAddRoom}>{$ui("Add room")}</button>
      ) : (
        <p className="text-sm text-muted-foreground">{$ui("Ask an admin to add a meeting room.")}</p>
      )}
    </div>
  );
}
