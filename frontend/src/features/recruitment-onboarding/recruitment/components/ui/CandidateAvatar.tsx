import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { initials } from "../../hireUtils";

const PALETTE = [
  "bg-indigo-50 text-indigo-700",
  "bg-emerald-50 text-emerald-700",
  "bg-amber-50 text-amber-700",
  "bg-sky-50 text-sky-700",
  "bg-violet-50 text-violet-700",
  "bg-rose-50 text-rose-700",
  "bg-teal-50 text-teal-700",
];

const SIZES = {
  xs: "w-7 h-7 text-[10px]",
  sm: "w-9 h-9 text-xs",
  md: "w-10 h-10 text-xs",
  lg: "w-12 h-12 text-sm",
} as const;

function paletteIndex(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) | 0;
  return Math.abs(hash) % PALETTE.length;
}

interface CandidateAvatarProps {
  name: string;
  size?: keyof typeof SIZES;
  className?: string;
}

export const CandidateAvatar = memo(function CandidateAvatar({
  name,
  size = "md",
  className = "",
}: CandidateAvatarProps) {
  const $ui = useAppUiText();
  return (
    <span
      aria-hidden="true"
      className={`rounded-full inline-flex items-center justify-center font-semibold shrink-0 select-none ${SIZES[size]} ${PALETTE[paletteIndex(name)]} ${className}`}
    >
      {$ui(initials(name))}
    </span>
  );
});
