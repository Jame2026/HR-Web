import translate from '@fluentui/svg-icons/icons/translate_20_regular.svg?url';
import checkmark from '@fluentui/svg-icons/icons/checkmark_16_regular.svg?url';
import language from '@/assets/icons/language.png?url';
import appearance from '@/assets/icons/appearance.png?url';
import { cn } from '@/lib/utils';

const icons = { translate, checkmark, language, appearance };

/** Decorative icons; the parent control supplies the accessible name. */
export function FluentIcon({ name, className }: { name: keyof typeof icons; className?: string }) {
  const mask = `url("${icons[name]}") center / contain no-repeat`;
  return <span aria-hidden="true" className={cn('inline-block size-5 shrink-0 bg-current [forced-color-adjust:preserve-parent-color]', className)}
    style={{ mask, WebkitMask: mask }} />;
}
