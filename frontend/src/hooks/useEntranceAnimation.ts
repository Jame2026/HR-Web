import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';

/** Scoped entrances with cleanup for navigation, Strict Mode, and motion preferences. */
export function useEntranceAnimation(key: string, selector?: string) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let context: gsap.Context | undefined;
    const animate = () => {
      context?.revert();
      if (preference.matches) return;
      context = gsap.context(() => {
        const targets = selector ? Array.from(root.querySelectorAll(selector)).slice(0, 12) : [root];
        if (!targets.length) return;
        gsap.from(targets, {
          opacity: selector ? 0 : 0.85,
          ...(selector ? { y: 16 } : {}),
          duration: selector ? 0.45 : 0.12,
          stagger: selector ? 0.035 : 0,
          ease: 'power2.out',
          clearProps: selector ? 'opacity,transform' : 'opacity',
        });
      }, root);
    };
    animate();
    preference.addEventListener('change', animate);
    return () => {
      preference.removeEventListener('change', animate);
      context?.revert();
    };
  }, [key, selector]);

  return ref;
}
