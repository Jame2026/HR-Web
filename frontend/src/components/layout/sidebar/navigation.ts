/** Match navigation destinations while allowing detail routes and extra filters. */
export function isNavRouteActive(target: string, location: { pathname: string; search: string }, defaultTabOnly = false): boolean {
  const [pathname, query] = target.split("?");
  const expected = new URLSearchParams(query);
  if (pathname === "/missions" && expected.get("tab") === "working-outside" &&
    ["/working-outside/create", "/working-outside/request"].includes(location.pathname)) return true;
  if (location.pathname !== pathname && !location.pathname.startsWith(`${pathname}/`)) return false;
  const actual = new URLSearchParams(location.search);
  if (pathname === "/assets" && expected.has("tab")) {
    if (actual.get("tab") === "settings" && actual.get("from") === "register") {
      return expected.get("tab") === "assets" && expected.get("action") === "register";
    }
    if (expected.has("action")) {
      return expected.get("tab") === actual.get("tab") && expected.get("action") === actual.get("action") && actual.get("view") !== "approvals";
    }
    if (actual.get("view") === "approvals") return expected.get("tab") === "requests";
    if ((actual.get("tab") === "assignments" && ["assign", "return"].includes(actual.get("action") || "")) ||
      (actual.get("tab") === "assets" && ["register", "purchase", "repair"].includes(actual.get("action") || ""))) return false;
    if (!actual.has("tab") && !actual.has("highlight")) return expected.get("tab") === "assets";
    if (["settings", "categories"].includes(actual.get("tab") || "")) return expected.get("tab") === "assets";
  }
  if (!query) return !defaultTabOnly || !actual.has("tab");
  return [...expected].every(([key, value]) => actual.get(key) === value);
}
