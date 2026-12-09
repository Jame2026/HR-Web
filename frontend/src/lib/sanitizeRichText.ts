import DOMPurify from "dompurify";

/**
 * Sanitize user-authored rich text before it is rendered as HTML.
 * Content from these fields is submitted by end users and persisted, so it must
 * never reach dangerouslySetInnerHTML or an editable element unverified.
 */
export function sanitizeRichText(dirty: string): string {
  return DOMPurify.sanitize(dirty, {
    ALLOWED_TAGS: [
      "p", "br", "span", "div",
      "b", "strong", "i", "em", "u", "s", "strike",
      "ul", "ol", "li",
      "h1", "h2", "h3", "h4", "h5", "h6",
      "blockquote", "a",
    ],
    ALLOWED_ATTR: ["href", "target", "rel", "style"],
    FORBID_TAGS: ["script", "style", "iframe", "object", "embed", "form", "input"],
    FORBID_ATTR: ["onerror", "onload", "onclick", "onmouseover", "onfocus"],
  });
}
