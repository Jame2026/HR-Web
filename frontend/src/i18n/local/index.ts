const modules = import.meta.glob<{ default: Record<string, string> }>('./*/*.ts');
const cache = new Map<string, Promise<Record<string, string>>>();

/** Load only the requested language's local bundles; no translation service is used at runtime. */
export function loadMessages(language: string): Promise<Record<string, string>> {
  const lang = language.split('-')[0];
  let pending = cache.get(lang);
  if (!pending) {
    const loaders = Object.entries(modules).filter(([path]) => path.startsWith(`./${lang}/`));
    if (!loaders.length) return Promise.reject(new Error(`Unsupported UI language: ${lang}`));
    pending = Promise.all(loaders.map(([, load]) => load())).then(bundles =>
      Object.assign({}, ...bundles.map(bundle => bundle.default)) as Record<string, string>);
    cache.set(lang, pending);
    pending.catch(() => cache.delete(lang));
  }
  return pending;
}
