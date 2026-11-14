import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface RatingStarsProps {
  value: number;
  onRate?: (rating: number) => void;
  size?: "sm" | "md";
  ariaLabel?: string;
}

const SIZES = { sm: "text-sm", md: "text-base" } as const;

export const RatingStars = memo(function RatingStars({
  value,
  onRate,
  size = "sm",
  ariaLabel = "Candidate rating",
}: RatingStarsProps) {
  const $ui = useAppUiText();
  const interactive = Boolean(onRate);
  return (
    <div
      className="flex items-center gap-0.5"
      role={interactive ? undefined : "img"}
      aria-label={interactive ? undefined : $ui("{{value0}}: {{value1}} out of 5", { value0: (ariaLabel), value1: (value) })}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= value;
        const cls = `text-xs ${SIZES[size]} transition-colors ${
          filled ? "text-amber-400" : interactive ? "text-gray-300 hover:text-amber-300" : "text-gray-300"
        }`;
        return interactive ? (
          <button
            key={star}
            type="button"
            onClick={() => onRate!(star)}
            aria-label={$ui("{{value0}}: {{value1}} of 5", { value0: (ariaLabel), value1: (star) })}
            className={`${cls} cursor-pointer`}
          >
            <i className={filled ? "ri-star-fill" : "ri-star-line"} />
          </button>
        ) : (
          <i key={star} className={filled ? "ri-star-fill" : "ri-star-line"} />
        );
      })}
    </div>
  );
});
