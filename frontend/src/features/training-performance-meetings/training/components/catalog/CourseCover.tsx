import { toCategory, CATEGORY_STYLES } from "./categories";

interface CourseCoverProps {
  category: string;
  coverUrl: string | null;
  className?: string;
}

/** Course image, or artwork in the category colours when there is none. Decorative: the title is shown next to it. */
export function CourseCover({ category, coverUrl, className = "aspect-[16/9]" }: CourseCoverProps) {
  if (coverUrl) return <img src={coverUrl} alt="" loading="lazy" className={`w-full object-cover ${className}`} />;
  const style = CATEGORY_STYLES[toCategory(category)];
  return (
    <div className={`relative w-full overflow-hidden ${className}`} style={{ backgroundColor: style.bg }} aria-hidden="true">
      <svg viewBox="0 0 320 180" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <path d="M0 112C55 82 105 82 160 108S265 138 320 96V180H0Z" fill={style.light} />
        <path d="M0 146C60 118 112 126 170 146S272 160 320 130V180H0Z" fill={style.wave} />
      </svg>
      <i className={`${style.iconClass} absolute left-4 top-3 text-4xl`} style={{ color: style.icon }} />
    </div>
  );
}
