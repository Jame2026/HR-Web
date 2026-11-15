/** Match navigation destinations while allowing detail routes and extra filters. */
export function isNavRouteActive(target: string, location: { pathname: string; search: string }, defaultTabOnly = false): boolean {
  const [pathname, query] = target.split("?");
  const expected = new URLSearchParams(query);
  if (pathname === "/missions" && expected.get("tab") === "working-outside" &&
    ["/working-outside/create", "/working-outside/request"].includes(location.pathname)) return true;
  if (location.pathname !== pathname && !location.pathname.startsWith(`${pathname}/`)) return false;
  const actual = new URLSearchParams(location.search);
  if (!query) return !defaultTabOnly || !actual.has("tab");
  return [...expected].every(([key, value]) => actual.get(key) === value);
}
