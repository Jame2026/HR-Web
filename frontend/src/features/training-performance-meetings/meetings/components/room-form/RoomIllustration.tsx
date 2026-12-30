/** Decorative meeting room, used when a room has no photo. Chairs take the room color. */
export function RoomIllustration({ color, className = "h-full w-full" }: { color: string; className?: string }) {
  return (
    <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true" focusable="false">
      <rect width="320" height="180" fill="#EEF1F8" />
      <rect y="126" width="320" height="54" fill="#DCE1EE" />
      {/* window */}
      <rect x="22" y="24" width="62" height="70" rx="4" fill="#CFE6F7" stroke="#FFFFFF" strokeWidth="5" />
      <path d="M53 24v70M22 59h62" stroke="#FFFFFF" strokeWidth="3" />
      {/* screen */}
      <rect x="108" y="22" width="108" height="62" rx="5" fill="#161B2E" />
      <rect x="114" y="28" width="96" height="50" rx="2" fill="#FFFFFF" />
      <path d="M124 68l18-18 14 10 22-22 22 16" fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      {/* plant */}
      <path d="M276 108c-22-6-22-34-20-42 14 6 22 18 20 42zm2 0c22-8 24-30 22-40-16 6-24 18-22 40zm-1-2c-10-22-4-40 2-48 10 12 10 30-2 48z" fill="#34A884" />
      <path d="M262 106h30l-5 34h-20z" fill="#B9825A" />
      {/* chairs behind the table */}
      <g fill={color}>
        {[94, 142, 190].map((x) => <rect key={x} x={x} y="94" width="36" height="38" rx="10" />)}
      </g>
      {/* table */}
      <rect x="64" y="122" width="192" height="16" rx="8" fill="#FFFFFF" stroke="#C3CADD" strokeWidth="2" />
      <path d="M92 138v28M228 138v28" stroke="#8D96B0" strokeWidth="7" strokeLinecap="round" />
      {/* chairs in front */}
      <g fill={color}>
        {[112, 172].map((x) => (
          <g key={x}>
            <rect x={x} y="134" width="36" height="28" rx="9" />
            <path d={`M${x + 8} 162v12M${x + 28} 162v12`} stroke={color} strokeWidth="4" strokeLinecap="round" />
          </g>
        ))}
      </g>
    </svg>
  );
}
