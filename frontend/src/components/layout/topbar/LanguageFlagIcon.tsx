type LanguageCode = "en" | "km";

function UnitedKingdomFlag() {
  return (
    <svg viewBox="0 0 60 40" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
      <rect width="60" height="40" fill="#01247B" />
      <path d="M0,0 L60,40 M60,0 L0,40" stroke="#FFFFFF" strokeWidth="8" />
      <path d="M0,0 L60,40 M60,0 L0,40" stroke="#C8102E" strokeWidth="3" />
      <path d="M30,0 V40 M0,20 H60" stroke="#FFFFFF" strokeWidth="13" />
      <path d="M30,0 V40 M0,20 H60" stroke="#C8102E" strokeWidth="8" />
    </svg>
  );
}

function CambodiaFlag() {
  return (
    <svg viewBox="0 0 60 40" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
      <rect width="60" height="40" fill="#032EA1" />
      <rect y="10" width="60" height="20" fill="#E00025" />
      <g fill="#FFFFFF">
        <rect x="19" y="23" width="22" height="3" />
        <rect x="28.5" y="14.5" width="3" height="8.5" />
        <path d="M28.5,14.5 L30,12 L31.5,14.5 Z" />
        <rect x="22.5" y="18" width="4" height="5" />
        <path d="M22.5,18 L24.5,16 L26.5,18 Z" />
        <rect x="33.5" y="18" width="4" height="5" />
        <path d="M33.5,18 L35.5,16 L37.5,18 Z" />
      </g>
    </svg>
  );
}

export default function LanguageFlagIcon({ code, className = "size-5" }: { code: LanguageCode; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 overflow-hidden rounded-full ring-1 ring-border/60 ${className}`}
    >
      {code === "km" ? <CambodiaFlag /> : <UnitedKingdomFlag />}
    </span>
  );
}
