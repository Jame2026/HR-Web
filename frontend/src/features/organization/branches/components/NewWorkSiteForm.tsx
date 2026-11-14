import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface NewWorkSiteFormProps {
  newSiteName: string;
  setNewSiteName: (name: string) => void;
  newSiteAddress: string;
  setNewSiteAddress: (addr: string) => void;
  savingSite: boolean;
  locatingNew: boolean;
  onUseCurrentLocation: (setter: (v: string) => void, setLoc: (v: boolean) => void) => void;
  setLocatingNew: (v: boolean) => void;
  onCancel: () => void;
  onSubmit: () => void;
}

export const NewWorkSiteForm = memo(function NewWorkSiteForm({
  newSiteName,
  setNewSiteName,
  newSiteAddress,
  setNewSiteAddress,
  savingSite,
  locatingNew,
  onUseCurrentLocation,
  setLocatingNew,
  onCancel,
  onSubmit,
}: NewWorkSiteFormProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-muted rounded-xl p-3.5 border border-border mb-3 space-y-2.5">
      <p className="text-[12px] font-bold text-foreground">{$ui("New Work Site")}</p>
      <input
        type="text"
        placeholder={$ui("Site name (e.g. Building A, Floor 3)")}
        value={newSiteName}
        onChange={(e) => setNewSiteName(e.target.value)}
        className="w-full px-3 py-1.5 text-xs bg-white border border-border rounded-lg focus:outline-none focus:border-primary"
      />
      <div className="relative">
        <input
          type="text"
          placeholder={$ui("Site location / address")}
          value={newSiteAddress}
          onChange={(e) => setNewSiteAddress(e.target.value)}
          className="w-full px-3 pr-8 py-1.5 text-xs bg-white border border-border rounded-lg focus:outline-none focus:border-primary"
        />
        <button
          type="button"
          onClick={() => onUseCurrentLocation(setNewSiteAddress, setLocatingNew)}
          disabled={locatingNew}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary cursor-pointer"
          title={$ui("Use current location")}
        >
          <i className={locatingNew ? "ri-loader-4-line animate-spin text-xs" : "ri-map-pin-user-line text-xs"} />
        </button>
      </div>
      <div className="flex justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1 text-xs text-foreground hover:bg-accent rounded-lg cursor-pointer"
        >{$ui("Cancel")}</button>
        <button
          type="button"
          onClick={onSubmit}
          disabled={savingSite || !newSiteName.trim() || !newSiteAddress.trim()}
          className="px-3 py-1 text-xs font-bold bg-primary text-primary-foreground rounded-lg hover:bg-primary disabled:opacity-50 cursor-pointer"
        >
          {savingSite ? $ui("Adding...") : $ui("Add Site")}
        </button>
      </div>
    </div>
  );
});
