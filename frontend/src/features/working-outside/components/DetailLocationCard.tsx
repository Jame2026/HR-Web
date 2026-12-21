import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { cn } from "@/lib/utils";
import { hasValidCoordinates } from "../locationMap";
import { LocationMapPreview } from "./LocationMapPreview";

interface LocationCardItemProps {
  label: "Check-in Location" | "Check-out Location";
  iconColor: "emerald" | "blue";
  pinIconClass: string;
  address?: string | null;
  lat: number | null;
  lng: number | null;
}

const MARKER_HEX: Record<"emerald" | "blue", string> = {
  emerald: "#10b981",
  blue: "#2563eb",
};

function LocationCardItem({
  label,
  iconColor,
  pinIconClass,
  address,
  lat,
  lng,
}: Readonly<LocationCardItemProps>) {
  const $ui = useAppUiText();
  const hasCoords = hasValidCoordinates(lat, lng);

  let addressText = $ui("Location unavailable");
  if (address?.trim()) {
    addressText = address.trim();
  } else if (hasCoords) {
    addressText = $ui("{{value0}}, {{value1}}", { value0: lat, value1: lng });
  }

  return (
    <div className="min-w-0 border border-border bg-muted rounded-lg p-3 space-y-2">
      <div className="flex items-start gap-2">
        <i className={`${pinIconClass} text-sm mt-0.5 shrink-0`} />
        <div className="min-w-0 flex-1">
          <p className="text-[12.5px] font-semibold text-foreground sm:text-xs">
            {$ui(label)}
          </p>
          <p
            title={addressText}
            className={cn(
              "text-[12.5px] mt-0.5 line-clamp-2 break-words text-muted-foreground sm:text-xs",
              !hasCoords && "font-medium",
            )}
          >
            {addressText}
          </p>
        </div>
      </div>

      {hasCoords ? (
        <LocationMapPreview
          title={$ui(label)}
          markerColor={MARKER_HEX[iconColor]}
          lat={lat as number}
          lng={lng as number}
        />
      ) : (
        <div className="h-32 rounded-md border border-dashed border-border flex flex-col items-center justify-center gap-1 bg-muted px-3 text-center">
          <i className="ri-map-2-line text-xl text-slate-300 dark:text-foreground" aria-hidden="true" />
          <p className="text-[11px] font-medium text-muted-foreground">{$ui("No location recorded")}</p>
        </div>
      )}
    </div>
  );
}

interface DetailLocationCardProps {
  checkInAddress?: string | null;
  checkInLat: number | null;
  checkInLng: number | null;
  checkOutAddress?: string | null;
  checkOutLat: number | null;
  checkOutLng: number | null;
}

export function DetailLocationCard({
  checkInAddress,
  checkInLat,
  checkInLng,
  checkOutAddress,
  checkOutLat,
  checkOutLng,
}: Readonly<DetailLocationCardProps>) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white border border-border rounded-lg shadow-2xs overflow-hidden">
      <div className="flex items-center gap-1.5 px-3.5 py-2.5 border-b border-border">
        <i className="ri-map-pin-line text-primary dark:text-blue-400 text-sm" />
        <h3 className="wo-detail-heading text-[13px] font-semibold text-foreground sm:font-bold">{$ui("Location Information")}</h3>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3 [&>*]:min-w-0">
        <LocationCardItem
          label={$ui("Check-in Location")}
          iconColor="emerald"
          pinIconClass="ri-map-pin-2-fill text-emerald-500"
          address={checkInAddress}
          lat={checkInLat}
          lng={checkInLng}
        />

        <LocationCardItem
          label={$ui("Check-out Location")}
          iconColor="blue"
          pinIconClass="ri-map-pin-2-fill text-blue-600"
          address={checkOutAddress}
          lat={checkOutLat}
          lng={checkOutLng}
        />
      </div>
    </div>
  );
}
