const APP_PRINT_FONT_FACES = [
  { file: "open-sans-latin-wght-normal", style: "normal" },
  { file: "open-sans-latin-wght-italic", style: "italic" },
  { file: "open-sans-latin-ext-wght-normal", style: "normal" },
  { file: "open-sans-latin-ext-wght-italic", style: "italic" },
] as const;

export function appPrintFontFaceCss(): string {
  const origin = window.location.origin;
  return APP_PRINT_FONT_FACES.map(
    ({ file, style }) =>
      `@font-face{font-family:"Open Sans";font-style:${style};font-weight:300 800;font-display:swap;src:url("${origin}/fonts/open-sans/${file}.woff2") format("woff2")}`,
  ).join("");
}

export function withAppPrintFont(html: string): string {
  const style = `<style>${appPrintFontFaceCss()}</style>`;
  const headTag = /<head[^>]*>/i;
  return headTag.test(html) ? html.replace(headTag, (tag) => `${tag}${style}`) : `${style}${html}`;
}
