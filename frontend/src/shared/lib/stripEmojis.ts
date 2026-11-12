export function stripEmojis(text: string): string {
  if (!text) return "";
  return text
    .replace(/\p{Extended_Pictographic}|\p{Emoji_Presentation}/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}
