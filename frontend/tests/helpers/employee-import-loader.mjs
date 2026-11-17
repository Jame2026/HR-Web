import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";
const require = createRequire(import.meta.url);
export function importTestModules(stubs = {}) {
  const cache = new Map();
  function load(path) {
    path = resolve(path);
    if (cache.has(path)) return cache.get(path);
    if (path.endsWith(".json")) return { default: JSON.parse(readFileSync(path, "utf8")) };
    const exports = {};
    cache.set(path, exports);
    const compiled = ts.transpileModule(readFileSync(path, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    new Function("exports", "require", compiled)(exports, name => {
      if (Object.hasOwn(stubs, name)) return stubs[name];
      if (name === "@/i18n/ui-text") return { uiText: text => text };
      if (name === "@/components/Toast") return { toast: () => {} };
      if (name === "xlsx") return load("frontend/src/lib/xlsx.ts");
      if (name.startsWith("@/")) return load(resolve("frontend/src", name.slice(2) + ".ts"));
      if (name.startsWith(".")) return load(resolve(dirname(path), name.endsWith(".json") ? name : name + ".ts"));
      return require(name);
    });
    return exports;
  }
  return load;
}
