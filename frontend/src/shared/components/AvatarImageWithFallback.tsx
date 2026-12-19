import { useState, type ReactNode } from "react";

interface Props {
  src?: string | null;
  alt?: string;
  className?: string;
  children: ReactNode;
}

/** Storage permits CORS requests but blocks ordinary cross-origin image embeds. */
export function AvatarImageWithFallback({ src, alt = "", className, children }: Props) {
  const [failed, setFailed] = useState<string>();
  if (!src || failed === src) return <>{children}</>;
  const stored = /\/(?:public\/photos|avatars)\//.test(src) || /[?&]X-Amz-Signature=/i.test(src);
  return <img crossOrigin={stored ? "anonymous" : undefined} src={src} alt={alt}
    className={className} onError={() => setFailed(src)} />;
}
