import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { StationeryItem } from "../../types";

interface StationeryRestockModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetItem: StationeryItem | null;
  restockQuantity: number;
  setRestockQuantity: (n: number) => void;
  onConfirm: (e: React.FormEvent) => void;
}

export function StationeryRestockModal({
  isOpen,
  onClose,
  targetItem,
  restockQuantity,
  setRestockQuantity,
  onConfirm,
}: StationeryRestockModalProps) {
  const $ui = useAppUiText();
  if (!isOpen || !targetItem) return null;

  const newTotal = targetItem.stock_quantity + (Number(restockQuantity) || 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-2xs animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-border space-y-4">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div>
            <h3 className="text-base font-extrabold text-foreground">{$ui("Restock Supply Units")}</h3>
            <p className="text-xs text-muted-foreground font-medium">{$ui("Add new delivery quantity to inventory.")}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-muted-foreground hover:text-foreground rounded-lg hover:bg-accent cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <form onSubmit={onConfirm} className="space-y-4">
          <div className="bg-muted rounded-2xl p-3 border border-border space-y-1">
            <p className="text-xs font-bold text-foreground">{targetItem.name}</p>
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>{$ui("SKU:")}{" "}{targetItem.sku}</span>
              <span>{$ui("Current:")}{" "}<strong className="text-foreground">{targetItem.stock_quantity} {targetItem.unit}</strong></span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-foreground mb-1">{$ui("Quantity to Add (+")}{targetItem.unit})
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="1"
                required
                value={restockQuantity}
                onChange={(e) => setRestockQuantity(Number(e.target.value) || 0)}
                className="w-full px-3.5 py-2 border border-border rounded-xl text-sm font-bold text-emerald-700 tabular-nums focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div className="flex gap-2 mt-2">
              {[5, 10, 20, 50].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setRestockQuantity(preset)}
                  className="px-2.5 py-1 bg-muted hover:bg-accent text-foreground text-xs font-bold rounded-lg transition-colors cursor-pointer"
                >
                  +{preset}
                </button>
              ))}
            </div>
          </div>

          <div className="p-3 bg-emerald-50/70 border border-emerald-200/60 rounded-xl text-xs text-emerald-900 font-medium flex items-center justify-between">
            <span>{$ui("New Stock Total:")}</span>
            <strong className="text-sm font-black text-emerald-700 tabular-nums">
              {newTotal} {targetItem.unit}
            </strong>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-foreground hover:bg-accent rounded-xl transition-all cursor-pointer"
            >{$ui("Cancel")}</button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-2xs transition-all cursor-pointer flex items-center gap-1.5"
            >
              <i className="ri-check-line font-bold" />{$ui("Confirm Restock")}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
