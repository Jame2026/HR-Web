import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useEffect, useState } from "react";
import type { ClockLocation } from "../types";
import { ClockLocationForm } from "./ClockLocationForm";
import { createClockLocationForm, type ClockLocationFormState } from "./clockLocationFormState";

export type { ClockLocationFormState } from "./clockLocationFormState";

interface ClockLocationModalProps {
  isOpen: boolean;
  editingLocation: ClockLocation | null;
  branches: { id: string; name: string }[];
  defaultBranchId?: string;
  saving: boolean;
  onClose: () => void;
  onSubmit: (form: ClockLocationFormState) => void;
}

export function ClockLocationModal({ isOpen, editingLocation, branches, defaultBranchId, saving, onClose, onSubmit }: ClockLocationModalProps) {
  const [form, setForm] = useState<ClockLocationFormState>(() => createClockLocationForm(editingLocation, branches, defaultBranchId));

  useEffect(() => {
    setForm(createClockLocationForm(editingLocation, branches, defaultBranchId));
  }, [editingLocation, isOpen, branches, defaultBranchId]);

  if (!isOpen) return null;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (form.name.trim()) onSubmit(form);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl border border-border shadow-xl max-w-lg w-full overflow-hidden">
        <ModalHeader editingLocation={editingLocation} onClose={onClose} />
        <ClockLocationForm branches={branches} editingLocation={editingLocation} form={form} saving={saving} onClose={onClose} onChange={setForm} onSubmit={handleSubmit} />
      </div>
    </div>
  );
}

function ModalHeader({ editingLocation, onClose }: Pick<ClockLocationModalProps, "editingLocation" | "onClose">) {
  const $ui = useAppUiText();
  return (
    <div className="flex items-center justify-between px-5 py-4 border-b border-border">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center"><i className="ri-map-pin-2-line text-lg" /></div>
        <div><h3 className="text-sm font-bold text-foreground">{editingLocation ? $ui("Edit Clock Location") : $ui("Add New Clock Location")}</h3><p className="text-[11px] text-muted-foreground">{$ui("Configure geofence coordinates and BU assignment")}</p></div>
      </div>
      <button type="button" onClick={onClose} className="w-7 h-7 flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"><i className="ri-close-line text-base" /></button>
    </div>
  );
}
