# Application localization

The React application supports English (`en`) and Khmer (`km`). The language
control is available in the application header and on the login, password
recovery, and password reset screens. The selected language is stored locally.

## Rendering text

Use `useUiText()` from `@/hooks/useUiText` inside React components and hooks:

```tsx
const text = useUiText();
return <button>{text('Actions for {{name}}', { name: employee.name })}</button>;
```

Add the same `ui.<English text>` key to both
`frontend/src/i18n/local/en/ui.ts` and `frontend/src/i18n/local/km/ui.ts`.
Preserve interpolation names such as `{{name}}` and `{{value0}}`. Translate the
complete sentence rather than separately joining translated fragments.

Existing domain keys such as `common.language` remain supported. Use
`AppUiText` for static JSX defined outside a component, and the pure `uiText`
helper for notifications and utility functions. A component that displays
translated text must subscribe to language changes through a translation hook.

Translate option labels at the rendering boundary. Keep record names, option
values, identifiers, API parameters, and saved data unchanged. Unknown custom
text and non-string values pass through unchanged. Use `getUiLocale()` for
displayed dates and numbers; export formats retain their existing contracts.

## Loading and switching

Locale files are bundled locally and loaded through Vite dynamic imports.
There is no runtime translation API. `changeUiLanguage()` preloads a requested
language before switching so an open form retains its state. A failed locale
load keeps the previous language, and the most recent language request wins.
Khmer uses the bundled Noto Sans Khmer font and updates the document language.

## Validation

Run these commands using the installed dependencies:

```sh
npm --prefix frontend run check:i18n
npm --prefix frontend test
npm --prefix frontend run type-check
npm --prefix frontend run lint
npm --prefix frontend run build
npm run test:modules
```

The source audit checks static English JSX, literal UI attributes, and literal
translation references against the paired UI catalogues. Tests check catalogue
parity, interpolation, language switching, local bundle loading, and preservation
of custom values. These checks do not prove the quality of every translation or
cover arbitrary text returned by external services.

The current pass contains 9,380 paired UI entries across the application. Long
help text and less common messages include machine-assisted Khmer drafts;
these still benefit from a native-language editorial review. User-authored
records, brand names, technical identifiers, and untranslated server messages
are not automatically rewritten.
