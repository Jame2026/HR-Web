
export function formatLate(min: number): string {
  const total = Math.max(0, Math.round(min));
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (!hours) return `${minutes}m`;
  if (!minutes) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

export function goToSection(id = "attendance"): boolean {
  if (typeof document === "undefined") return false;
  const element = document.getElementById(id);
  if (!element) return false;

  const reduceMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  element.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });

  const ring = "0 0 0 3px rgba(125, 211, 252, 0.95)";
  if (typeof element.animate === "function") {
    element.animate(
      [
        { boxShadow: "0 0 0 0 rgba(125, 211, 252, 0)", offset: 0 },
        { boxShadow: ring, offset: 0.15 },
        { boxShadow: ring, offset: 0.65 },
        { boxShadow: "0 0 0 0 rgba(125, 211, 252, 0)", offset: 1 },
      ],
      { duration: 1400, easing: "ease-out" }
    );
  } else {
    const previous = element.style.boxShadow;
    element.style.boxShadow = ring;
    window.setTimeout(() => {
      element.style.boxShadow = previous;
    }, 1400);
  }
  return true;
}
