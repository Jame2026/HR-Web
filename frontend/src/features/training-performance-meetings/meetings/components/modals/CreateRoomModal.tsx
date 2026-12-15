import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { api } from "@/shared/lib/apiClient";
import { uploadMediaToS3 } from "@/lib/s3-storage";
import { COLOR_PRESETS, AMENITY_ITEMS } from "../../constants";
import { ColorPickerRadioGroup } from "./ColorPickerRadioGroup";
import { AmenitiesSelectDropdown } from "./AmenitiesSelectDropdown";
import { RoomImageUploadSection } from "./RoomImageUploadSection";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
  showToast: (type: string, message: string) => void;
  branchId?: string | null;
  branchName?: string;
  branches?: { id: string; name: string; is_site?: boolean }[];
  isSuperAdmin?: boolean;
}

const FLOOR_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export const CreateRoomModal = memo(function CreateRoomModal({
  isOpen, onClose, onCreated, showToast, branchId, branchName, branches = [], isSuperAdmin = true,
}: Props) {
  const $ui = useAppUiText();
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [buList, setBuList] = useState<{ id: string; name: string }[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string>(() => branchId || "all");
  const [name, setName] = useState("");
  const [capacity, setCapacity] = useState(10);
  const [floor, setFloor] = useState<number>(3);
  const [isOtherFloor, setIsOtherFloor] = useState(false);
  const [color, setColor] = useState(COLOR_PRESETS[0]);
  const [customColor, setCustomColor] = useState("");
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>(["4K Display TV", "High-speed Wi-Fi", "AC Climate"]);
  const [customAmenity, setCustomAmenity] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prevOverflow; };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    void api.get<{ id: string; name: string }[]>("/reference/branches")
      .then((data) => {
        if (data.length > 0) setBuList(data);
        else if (branches && branches.length > 0) setBuList(branches.filter((b) => !b.is_site && !b.id.startsWith("site:")));
      }).catch(() => {
        if (branches.length > 0) setBuList(branches.filter((b) => !b.is_site && !b.id.startsWith("site:")));
      });
  }, [isOpen, branches]);

  const handleSelectFile = (file: File | null) => {
    setImageFile(file);
    setImagePreview(file ? URL.createObjectURL(file) : null);
  };

  const reset = () => {
    setName(""); setCapacity(10); setFloor(3); setIsOtherFloor(false);
    setColor(COLOR_PRESETS[0]); setCustomColor("");
    setSelectedAmenities(["4K Display TV", "High-speed Wi-Fi", "AC Climate"]);
    setCustomAmenity(""); setImageFile(null); setImagePreview(null); setUploadProgress(0);
    setSelectedBranchId(branchId || "all");
  };

  const handleClose = () => { reset(); onClose(); };
  const toggleAmenity = (a: string) => setSelectedAmenities((p) => p.includes(a) ? p.filter((x) => x !== a) : [...p, a]);
  const addCustomAmenity = () => {
    const trimmed = customAmenity.trim();
    if (trimmed && !selectedAmenities.includes(trimmed)) setSelectedAmenities((p) => [...p, trimmed]);
    setCustomAmenity("");
  };

  const handleSubmit = async () => {
    if (!name.trim()) return showToast("error", "Room name is required.");
    const finalBranchId = selectedBranchId === "all" ? null : (selectedBranchId || branchId || null);

    setSaving(true);
    try {
      let s3ImageUrl: string | null = null;
      if (imageFile) {
        setUploadProgress(10);
        const uploaded = await uploadMediaToS3(imageFile, { purpose: "meeting-room-photo", ownerId: null }, (pct) => setUploadProgress(pct));
        s3ImageUrl = uploaded.url;
      }

      const payload: any = {
        name: name.trim(), capacity, floor, color: customColor || color,
        amenities: selectedAmenities, branch_id: finalBranchId, image_url: s3ImageUrl,
      };

      await api.post("/meetings-training/meeting-rooms/rooms", payload);
      
      showToast("success", `Room "${name.trim()}" created successfully!`);
      reset(); onCreated(); onClose();
    } catch (err: any) {
      showToast("error", err?.message || "Failed to create room.");
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 w-screen h-screen">
      <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity" onClick={handleClose} />
      <div className="relative w-full max-w-xl sm:max-w-2xl bg-white rounded-3xl p-6 sm:p-7 shadow-2xl border border-border animate-in zoom-in-95 duration-150 max-h-[92vh] overflow-y-auto space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-border">
          <div>
            <h3 className="text-lg sm:text-xl font-bold text-foreground">{$ui("Add New Meeting Room")}</h3>
            <p className="text-xs text-muted-foreground mt-0.5">{$ui("Configure BU branch, room specs, floor, and AWS photo")}</p>
          </div>
          <button type="button" onClick={handleClose} className="w-8 h-8 rounded-xl hover:bg-accent flex items-center justify-center text-muted-foreground cursor-pointer">
            <i className="ri-close-line text-xl" />
          </button>
        </div>

        <div className="space-y-3.5">
          {isSuperAdmin || buList.length > 0 ? (
            <div>
              <label className="text-xs sm:text-sm font-bold text-foreground block mb-1.5">{$ui("Business Unit (BU) / Branch")}<span className="text-rose-500">*</span>
              </label>
              <select
                value={selectedBranchId} onChange={(e) => setSelectedBranchId(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs sm:text-sm font-bold text-foreground focus:outline-none focus:border-primary cursor-pointer"
              >
                <option value="all">{$ui("🏢 All Business Units (Shared Company-wide)")}</option>
                {buList.map((b) => (<option key={b.id} value={b.id}>🏢 {b.name}</option>))}
              </select>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 px-3.5 py-2.5 bg-blue-50/70 dark:bg-sky-950/30 border border-blue-100 dark:border-sky-800/40 rounded-xl text-xs sm:text-sm text-blue-950 dark:text-sky-200 font-medium">
              <i className="ri-building-line text-primary dark:text-sky-400 text-base" />
              <span>{$ui("Creating for:")}{" "}<strong className="font-bold">{branchName || $ui("Current Business Unit")}</strong></span>
            </div>
          )}

          <div>
            <label className="text-xs sm:text-sm font-bold text-foreground block mb-1.5">{$ui("Room Name")}{" "}<span className="text-rose-500">*</span></label>
            <input
              type="text" required value={name} onChange={(e) => setName(e.target.value)}
              placeholder={$ui("e.g., Executive Boardroom A")}
              className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs sm:text-sm font-semibold text-foreground focus:outline-none focus:border-primary"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs sm:text-sm font-bold text-foreground block mb-1.5">{$ui("Seating Capacity")}</label>
              <input
                type="number" min={1} max={200} value={capacity} onChange={(e) => setCapacity(Number(e.target.value) || 1)}
                className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs sm:text-sm font-bold text-foreground focus:outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="text-xs sm:text-sm font-bold text-foreground block mb-1.5">{$ui("Floor Location")}</label>
              <select
                value={isOtherFloor ? "other" : floor}
                onChange={(e) => {
                  if (e.target.value === "other") setIsOtherFloor(true);
                  else { setIsOtherFloor(false); setFloor(Number(e.target.value) || 3); }
                }}
                className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs sm:text-sm font-bold text-foreground focus:outline-none focus:border-primary cursor-pointer"
              >
                {FLOOR_OPTIONS.map((f) => (<option key={f} value={f}>{$ui("Floor")}{" "}{f}</option>))}
                <option value="other">{$ui("Other...")}</option>
              </select>
            </div>
          </div>

          <RoomImageUploadSection
            imageFile={imageFile} imagePreview={imagePreview}
            uploading={saving && Boolean(imageFile)} uploadProgress={uploadProgress}
            onSelectFile={handleSelectFile}
          />
          <ColorPickerRadioGroup color={color} setColor={setColor} customColor={customColor} setCustomColor={setCustomColor} />
          <AmenitiesSelectDropdown
            selectedAmenities={selectedAmenities} onToggleAmenity={toggleAmenity}
            onSelectAll={() => setSelectedAmenities(AMENITY_ITEMS.map((o) => o.label))}
            onClearAll={() => setSelectedAmenities([])}
            customAmenity={customAmenity} setCustomAmenity={setCustomAmenity} onAddCustomAmenity={addCustomAmenity}
          />
        </div>

        <div className="pt-3 border-t border-border flex items-center justify-end gap-2.5">
          <button type="button" onClick={handleClose} className="px-5 py-2.5 text-xs sm:text-sm font-bold text-muted-foreground hover:text-foreground dark:hover:text-slate-200 rounded-xl hover:bg-accent cursor-pointer">{$ui("Cancel")}</button>
          <button
            type="button" onClick={handleSubmit} disabled={saving}
            className="px-6 py-2.5 text-xs sm:text-sm font-bold text-primary-foreground bg-primary hover:bg-primary dark:bg-sky-600 dark:hover:bg-sky-500 rounded-xl shadow-xs cursor-pointer disabled:opacity-50 flex items-center gap-2"
          >
            {saving ? <><i className="ri-loader-4-line animate-spin" />{" "}{$ui("Creating...")}</> : $ui("Create Room")}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
});
