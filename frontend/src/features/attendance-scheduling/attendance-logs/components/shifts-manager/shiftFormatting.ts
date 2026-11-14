function formatTime12(timeStr?: string | null): string {
  if (!timeStr) return "";
  const parts = timeStr.split(":");
  if (parts.length < 2) return timeStr;
  const h = Number.parseInt(parts[0], 10);
  const ampm = h >= 12 ? "PM" : "AM";
  const displayH = h % 12 === 0 ? 12 : h % 12;
  return `${displayH}:${parts[1]} ${ampm}`;
}

export function deriveTimeDisplay(startTime?: string | null, endTime?: string | null): string {
  if (!startTime || !endTime) return "Flexible";
  return `${formatTime12(startTime)} - ${formatTime12(endTime)}`;
}

export function deriveCode(name: string, startTime?: string | null, endTime?: string | null): string {
  const trimmed = name.trim();
  const firstWord = trimmed.split(/[\s\-&_]+/)[0];
  if (/^[A-Za-z0-9]{2,6}$/.test(firstWord)) return firstWord.toUpperCase();
  if (startTime && endTime) return `${startTime.slice(0, 2)}${endTime.slice(0, 2)}`;
  return trimmed.slice(0, 4).toUpperCase();
}
