import { useRef, useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { buttonClass } from "./formShared";
import type { CourseForm } from "./useCourseForm";

const COVER_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_COVER_BYTES = 5 * 1024 * 1024;

const COVER_TEXT = { upload: "Upload cover", change: "Change cover", remove: "Remove cover", input: "Cover image", hint: "Best size: 1600 x 900" };

export function CoverField({ cover, text = COVER_TEXT }: { cover: CourseForm["cover"]; text?: typeof COVER_TEXT }) {
  const $ui = useUiText();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");

  const pick = (file: File | undefined) => {
    if (!file) return;
    if (!COVER_TYPES.includes(file.type)) return setError("Choose a JPG, PNG or WebP image");
    if (file.size > MAX_COVER_BYTES) return setError("The image must be 5 MB or smaller");
    setError("");
    cover.change(file);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" className={buttonClass} onClick={() => input.current?.click()}>
          <i className="ri-image-add-line" aria-hidden="true" />{$ui(cover.url ? text.change : text.upload)}
        </button>
        {cover.url && (
          <button type="button" className={buttonClass} onClick={() => { setError(""); cover.remove(); }}>
            <i className="ri-delete-bin-line" aria-hidden="true" />{$ui(text.remove)}
          </button>
        )}
      </div>
      <input ref={input} type="file" accept={COVER_TYPES.join(",")} className="hidden" aria-label={$ui(text.input)}
        onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
      <p className="text-xs text-muted-foreground">{$ui(text.hint)}</p>
      {error && <p role="alert" className="text-xs font-semibold text-[#B3204F]">{$ui(error)}</p>}
    </div>
  );
}
