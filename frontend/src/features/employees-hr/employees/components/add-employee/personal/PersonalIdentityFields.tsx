import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { PersonalSectionProps } from "./types";

export const PersonalIdentityFields = memo(function PersonalIdentityFields({
  form,
  onChange,
}: PersonalSectionProps) {
  const $ui = useAppUiText();
  const handleTitleChange = (title: string) => {
    onChange("title", title);
    if (title === "Mr") {
      onChange("gender", "Male");
    } else if (title === "Mrs" || title === "Ms") {
      onChange("gender", "Female");
    }
  };

  const handleNameChange = (first: string, last: string) => {
    onChange("first_name", first);
    onChange("last_name", last);
    const full = `${last} ${first}`.trim();
    onChange("full_name", full);

    const format = form.display_name_format || "last_first";
    if (format === "first_last") {
      onChange("display_name", `${first} ${last}`.trim());
    } else {
      onChange("display_name", full);
    }
  };

  return (
    <div className="space-y-3">
      {/* 1. Title */}
      <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
        <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">{$ui("Title")}<span className="text-rose-500">*</span>
        </label>
        <div className="sm:col-span-2">
          <select
            value={form.title || "Mr"}
            onChange={(e) => handleTitleChange(e.target.value)}
            className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary cursor-pointer"
          >
            <option value="Mr">{$ui("Mr")}</option>
            <option value="Mrs">{$ui("Mrs")}</option>
            <option value="Ms">{$ui("Ms")}</option>
          </select>
        </div>
      </div>

      {/* 2. First Name */}
      <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
        <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">{$ui("First Name")}<span className="text-rose-500">*</span>
        </label>
        <div className="sm:col-span-2">
          <input
            type="text"
            required
            value={form.first_name}
            onChange={(e) => handleNameChange(e.target.value, form.last_name)}
            placeholder={$ui("First Name")}
            className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>
      </div>

      {/* 3. Last Name */}
      <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
        <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">{$ui("Last Name")}<span className="text-rose-500">*</span>
        </label>
        <div className="sm:col-span-2">
          <input
            type="text"
            required
            value={form.last_name}
            onChange={(e) => handleNameChange(form.first_name, e.target.value)}
            placeholder={$ui("Last Name")}
            className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>
      </div>

      {/* 4. Display Name as */}
      <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
        <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">{$ui("Display Name as")}<span className="text-rose-500">*</span>
        </label>
        <div className="sm:col-span-2">
          <select
            value={form.display_name_format || "last_first"}
            onChange={(e) => {
              const fmt = e.target.value;
              onChange("display_name_format", fmt);
              if (fmt === "first_last") {
                onChange("display_name", `${form.last_name} ${form.first_name}`.trim());
              } else {
                onChange("display_name", `${form.last_name} ${form.first_name}`.trim());
              }
            }}
            className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary cursor-pointer"
          >
            <option value="last_first">
              {form.first_name || form.last_name ? `${form.last_name} ${form.first_name}`.trim() : $ui("Last Name First Name (Khmer Standard)")}
            </option>
            <option value="first_last">
              {form.first_name || form.last_name ? `${form.last_name} ${form.first_name}`.trim() : $ui("First Name Last Name")}
            </option>
          </select>
        </div>
      </div>

      {/* 5. Khmer Name */}
      <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
        <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">{$ui("Khmer Name")}</label>
        <div className="sm:col-span-2">
          <input
            type="text"
            value={form.kh_name}
            onChange={(e) => onChange("kh_name", e.target.value)}
            placeholder="ឈ្មោះជាភាសាខ្មែរ (e.g. សុខ តារា)"
            className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>
      </div>

      {/* 7. Employee ID */}
      <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
        <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">{$ui("Employee ID")}<span className="text-rose-500">*</span>
        </label>
        <div className="sm:col-span-2">
          <input
            type="text"
            value={form.employee_code || form.biometric_user_id || ""}
            onChange={(e) => {
              onChange("employee_code", e.target.value);
              onChange("biometric_user_id", e.target.value);
            }}
            placeholder={$ui("Auto Employee ID")}
            className="w-full px-3 py-1.5 bg-muted border border-input rounded text-xs font-mono text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>
      </div>
    </div>
  );
});
