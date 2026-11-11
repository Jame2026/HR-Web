import { HistoryEntry, HistoryField } from "./HistoryEntry";
import { memo } from "react";
import type { PersonalSectionProps } from "./types";

export const PersonalBankAccountsSection = memo(function PersonalBankAccountsSection({
  form,
  onChange,
}: PersonalSectionProps) {
  const handleAdd = () => {
    const current = form.bank_accounts || [];
    onChange("bank_accounts", [
      ...current,
      { payment_method: "Bank Transfer", account_number: "" },
    ]);
  };

  const handleRemove = (idx: number) => {
    const updated = [...(form.bank_accounts || [])];
    updated.splice(idx, 1);
    onChange("bank_accounts", updated);
  };

  return (
    <div className="pt-4 border-t border-slate-200 w-full">
      <div className="flex items-center justify-between mb-2.5">
        <h3 className="text-xs font-black text-[#253C7D] uppercase tracking-wider">
          Employee Bank Account
        </h3>
        <button
          type="button"
          onClick={handleAdd}
          className="w-7 h-7 rounded-none border border-sky-400 text-sky-600 hover:bg-sky-50 flex items-center justify-center text-base transition-colors cursor-pointer"
          title="Add Bank Account"
        >
          <i className="ri-add-line" />
        </button>
      </div>

      <div className="space-y-3">
            {form.bank_accounts && form.bank_accounts.length > 0 ? (
              form.bank_accounts.map((acc, idx) => (
                <HistoryEntry key={idx} title="Bank account" index={idx} onRemove={() => handleRemove(idx)}>
                  <HistoryField label="Payment Method">
                    <select
                      value={acc.payment_method}
                      onChange={(e) => {
                        const updated = [...(form.bank_accounts || [])];
                        updated[idx] = { ...updated[idx], payment_method: e.target.value };
                        onChange("bank_accounts", updated);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold focus:outline-none focus:border-[#253C7D]"
                    >
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="ABA Bank">ABA Bank</option>
                      <option value="ACLEDA Bank">ACLEDA Bank</option>
                      <option value="Canadia Bank">Canadia Bank</option>
                      <option value="Wing Bank">Wing Bank</option>
                      <option value="Cash">Cash</option>
                      <option value="Cheque">Cheque</option>
                    </select>
                  </HistoryField>
                  <HistoryField label="Bank Account Number">
                    <input
                      type="text"
                      value={acc.account_number}
                      onChange={(e) => {
                        const updated = [...(form.bank_accounts || [])];
                        updated[idx] = { ...updated[idx], account_number: e.target.value };
                        onChange("bank_accounts", updated);
                        if (idx === 0) {
                          onChange("bank_account_number", e.target.value);
                        }
                      }}
                      placeholder="e.g. 001 234 567"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-mono font-bold focus:outline-none focus:border-[#253C7D]"
                    />
                  </HistoryField>
                </HistoryEntry>
              ))
            ) : (
              <div className="border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-xs text-center text-slate-400">
                  No records found
                </div>
            )}
          </div>
    </div>
  );
});
