import { useLayoutEffect } from 'react';
import { gsap } from 'gsap';

const legacyOverlay = 'div.fixed.inset-0, div.fixed.top-0.bottom-0.right-0';
const surfaces = `[data-motion], [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [role="tabpanel"], ${legacyOverlay}`;

/** Observe mounted surfaces, including portals, without changing focus or layout. */
export function SystemMotion() {
  useLayoutEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const seen = new WeakSet<Element>();
    const active = new Map<HTMLElement, gsap.Context>();

    const stop = (element: HTMLElement) => {
      active.get(element)?.revert();
      active.delete(element);
    };
    const enter = (element: HTMLElement, order: number) => {
      if (element.dataset.motion === 'none' || element.closest('[data-motion="none"]')) return;
      // Legacy feature modals use full-screen wrappers instead of a shared dialog.
      // Do not also animate their nested backdrop layers.
      if (!element.dataset.motion && element.matches(legacyOverlay) && element.parentElement?.closest(legacyOverlay)) return;
      const closed = element.hidden || ['closed', 'inactive'].includes(element.dataset.state ?? '');
      if (closed) {
        stop(element);
        seen.delete(element);
        return;
      }
      if (seen.has(element) || !element.isConnected || element.getClientRects().length === 0) return;
      seen.add(element);
      // Leave large batches visible immediately; do not queue hundreds of row animations.
      if (preference.matches || order >= 20) return;
      const kind = element.dataset.motion;
      const context = gsap.context(() => {
        gsap.from(element, {
          opacity: 0,
          // Only explicitly marked surfaces scale; legacy positioned dialogs only fade.
          ...(kind === 'popover' || kind === 'toast' ? { scale: 0.98 } : {}),
          duration: kind === 'toast' ? 0.3 : 0.22,
          delay: kind === 'card' || kind === 'row' ? Math.min(order * 0.025, 0.15) : 0,
          ease: 'power2.out',
          onComplete: () => stop(element),
        });
      }, element);
      active.set(element, context);
    };
    const scan = (node: Node, pending: Set<HTMLElement>) => {
      if (!(node instanceof HTMLElement)) return;
      if (node.matches(surfaces)) pending.add(node);
      node.querySelectorAll<HTMLElement>(surfaces).forEach(element => pending.add(element));
    };
    const initial = new Set<HTMLElement>();
    scan(document.body, initial);
    let initialOrder = 0;
    initial.forEach((element) => enter(element, initialOrder++));

    const observer = new MutationObserver(records => {
      const pending = new Set<HTMLElement>();
      for (const record of records) {
        if (record.type === 'attributes') scan(record.target, pending);
        else record.addedNodes.forEach(node => scan(node, pending));
      }
      for (const element of active.keys()) {
        if (!element.isConnected) stop(element);
      }
      let order = 0;
      pending.forEach(element => enter(element, order++));
    });
    observer.observe(document.body, {
      childList: true, subtree: true, attributes: true,
      attributeFilter: ['data-state', 'hidden'],
    });
    const onPreferenceChange = () => {
      // Never replay existing content when the preference changes.
      for (const element of active.keys()) stop(element);
    };
    preference.addEventListener('change', onPreferenceChange);
    return () => {
      observer.disconnect();
      preference.removeEventListener('change', onPreferenceChange);
      for (const element of active.keys()) stop(element);
    };
  }, []);

  return null;
}
