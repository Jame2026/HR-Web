import React from "react";

interface LocationCardItemProps {
  label: "Check-in Location" | "Check-out Location";
  iconColor: string;
  pinIconClass: string;
  address?: string | null;
  lat: number | null;
  lng: number | null;
}

function LocationCardItem({
  label,
  pinIconClass,
  address,
  lat,
  lng,
}: LocationCardItemProps) {
  const hasCoords = lat != null && lng != null;

  return (
    <div className="border border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/20 rounded-lg p-2.5 space-y-2">
      <div className="flex items-start gap-2">
        <i className={`${pinIconClass} text-sm mt-0.5 shrink-0`} />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
            {label}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
            {address || (hasCoords ? `${lat}, ${lng}` : "--")}
          </p>
        </div>
      </div>

      {hasCoords ? (
        <div className="rounded-md overflow-hidden border border-slate-200 dark:border-slate-700 bg-white relative">
          <iframe
            title={label}
            width="100%"
            height="125"
            frameBorder="0"
            scrolling="no"
            marginHeight={0}
            marginWidth={0}
            src={`https://www.openstreetmap.org/export/embed.html?bbox=${lng - 0.005}%2C${lat - 0.004}%2C${lng + 0.005}%2C${lat + 0.004}&layer=mapnik&marker=${lat}%2C${lng}`}
            className="w-full h-32 block"
          />
          <a
            href={`https://www.google.com/maps?q=${lat},${lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="absolute bottom-1.5 right-1.5 bg-white/95 dark:bg-slate-900/95 hover:bg-white text-[9px] font-semibold text-blue-600 dark:text-blue-400 px-2 py-0.5 rounded shadow-2xs border border-slate-200 dark:border-slate-700 flex items-center gap-1"
          >
            <i className="ri-external-link-line" />
            Google Maps
          </a>
        </div>
      ) : (
        <div className="h-32 rounded-md border border-dashed border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center text-slate-400 bg-slate-50/50 dark:bg-slate-800/40">
          <i className="ri-map-2-line text-xl mb-1 text-slate-300 dark:text-slate-600" />
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            No location recorded
          </p>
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
}: DetailLocationCardProps) {
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-2xs overflow-hidden">
      <div className="flex items-center gap-1.5 px-3 py-1.5 border-b border-slate-100 dark:border-slate-800">
        <i className="ri-map-pin-line text-[#253C7D] dark:text-blue-400 text-xs" />
        <h3 className="text-xs font-bold text-slate-900 dark:text-white">
          Location Information
        </h3>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3">
        <LocationCardItem
          label="Check-in Location"
          iconColor="emerald"
          pinIconClass="ri-map-pin-2-fill text-emerald-500"
          address={checkInAddress}
          lat={checkInLat}
          lng={checkInLng}
        />

        <LocationCardItem
          label="Check-out Location"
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

