import { useState } from "react";

interface MaskedValueProps {
  value: string;
  showLabel: string;
  hideLabel: string;
}

export function MaskedValue({ value, showLabel, hideLabel }: Readonly<MaskedValueProps>) {
  const [visible, setVisible] = useState(false);

  return (
    <span className="inline-flex items-center gap-1.5">
      {visible ? value : "*****"}
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        className="text-muted-foreground hover:text-foreground cursor-pointer"
        title={visible ? hideLabel : showLabel}
        aria-label={visible ? hideLabel : showLabel}
      >
        <i className={visible ? "ri-eye-off-line" : "ri-eye-line"} />
      </button>
    </span>
  );
}
