import { useCallback, useEffect, useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { api, ApiClientError } from "@/shared/lib/apiClient";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/components/ui/dialog";
import { buttonClass, primaryButtonClass } from "../../training/components/form/formShared";
import type { MeetingRoom } from "../types";

interface DeleteRoomDialogProps {
  room: MeetingRoom;
  onClose: () => void;
  /** The room was deactivated or deleted; `message` is already translated. */
  onRemoved: (message: string) => void;
}

/** Remove a meeting room. Mount it to open it. */
export function DeleteRoomDialog({ room, onClose, onRemoved }: DeleteRoomDialogProps) {
  const $ui = useUiText();
  const path = `/meetings-training/meeting-rooms/rooms/${encodeURIComponent(room.id)}`;
  // There is no Radix trigger, so focus is returned to the opener by hand.
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  const [futureBookings, setFutureBookings] = useState<number | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [hasHistory, setHasHistory] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadImpact = useCallback(async () => {
    setLoadFailed(false);
    try {
      const impact = await api.get<{ futureBookings: number }>(`${path}/impact`);
      setFutureBookings(impact.futureBookings);
    } catch {
      setLoadFailed(true);
    }
  }, [path]);

  useEffect(() => { void loadImpact(); }, [loadImpact]);

  const run = async (action: () => Promise<string>) => {
    setBusy(true);
    setError("");
    try {
      onRemoved(await action());
    } catch (err) {
      if (err instanceof ApiClientError && err.statusCode === 409) {
        setHasHistory(true);
        setError($ui("This room has bookings, so it cannot be deleted. Deactivate it instead."));
      } else {
        setError($ui("Could not remove the room. Try again."));
      }
      setBusy(false);
    }
  };

  const deactivate = () => run(async () => {
    const { cancelled } = await api.post<{ cancelled: number }>(`${path}/deactivate`, {});
    return $ui("Room deactivated. {{value0}} bookings cancelled.", { value0: cancelled });
  });

  const remove = () => run(async () => {
    await api.delete(path);
    return $ui("Room deleted.");
  });

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent onCloseAutoFocus={(event) => { event.preventDefault(); opener?.focus(); }}>
        <DialogTitle className="pr-10">{$ui("Remove room \"{{value0}}\"", { value0: room.name })}</DialogTitle>
        <DialogDescription>
          {loadFailed
            ? $ui("Could not check this room's bookings.")
            : futureBookings === null
              ? $ui("Checking bookings...")
              : $ui("{{value0}} future bookings will be cancelled and the bookers notified.", { value0: futureBookings })}
        </DialogDescription>
        {error && <p role="alert" className="text-sm font-semibold text-[#B3204F]">{error}</p>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className={buttonClass} disabled={busy} onClick={onClose}>{$ui("Cancel")}</button>
          {futureBookings === 0 && !hasHistory && (
            <button type="button" className={buttonClass} disabled={busy} onClick={() => void remove()}>{$ui("Delete permanently")}</button>
          )}
          {loadFailed ? (
            <button type="button" className={primaryButtonClass} onClick={() => void loadImpact()}>{$ui("Retry")}</button>
          ) : (
            <button type="button" className={primaryButtonClass} disabled={busy || futureBookings === null} onClick={() => void deactivate()}>
              {$ui("Deactivate room")}
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
