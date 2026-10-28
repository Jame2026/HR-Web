import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import AutoImport from "unplugin-auto-import/vite";
// import { readdyJsxRuntimeProxyPlugin } from "./vite.jsx-runtime-proxy";

import { execSync } from "node:child_process";

const clientDir = import.meta.dirname || resolve(process.cwd(), "client");

function getCurrentGitBranch(): string {
  try {
    return execSync("git rev-parse --abbrev-ref HEAD", { encoding: "utf8", stdio: ["pipe", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
}

const base = process.env.BASE_PATH || "/";
const port = Number(process.env.PORT) || 3000;
const isPreview = process.env.IS_PREVIEW ? true : false;
//const proxyPlugins = isPreview ? [readdyJsxRuntimeProxyPlugin()] : [];

const currentBranch = getCurrentGitBranch();
const isLocalTesting = currentBranch === "local-testing";

// Default/urgent fix DB: jnrozihprpjvnofjlbtd (team test branch: local-testing uses mltkqbcjavgfclitgvin)
const activeSupabaseUrl = isLocalTesting
  ? "https://mltkqbcjavgfclitgvin.supabase.co"
  : "https://jnrozihprpjvnofjlbtd.supabase.co";

const activeSupabaseAnonKey = isLocalTesting
  ? "sb_publishable_P3DhfxCNXcp8pyrFFoGreg_UkGN96ao"
  : "sb_publishable_qWofxyEqn3G-sIzIlRJNJg_PCXZUuuz";

// https://vite.dev/config/
export default defineConfig({
  // Load .env from the monorepo root so VITE_* vars defined in root .env are available
  envDir: resolve(clientDir, ".."),
  define: {
    __BASE_PATH__: JSON.stringify(base),
    __IS_PREVIEW__: JSON.stringify(isPreview),
    __READDY_PROJECT_ID__: JSON.stringify(process.env.PROJECT_ID || ""),
    __READDY_VERSION_ID__: JSON.stringify(process.env.VERSION_ID || ""),
    __READDY_AI_DOMAIN__: JSON.stringify(process.env.READDY_AI_DOMAIN || ""),
    "import.meta.env.VITE_PUBLIC_SUPABASE_URL": JSON.stringify(activeSupabaseUrl),
    "import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY": JSON.stringify(activeSupabaseAnonKey),
  },
  plugins: [
    react() as any,
    AutoImport({
      imports: [
        'react',
        'react-router-dom',
        'react-i18next',
      ],
      dts: true,
    }) as any,
  ],
  base,
  build: {
    sourcemap: false,
    outDir: resolve(clientDir, "../out"),
    emptyOutDir: true,
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks: {
          "vendor-react": ["react", "react-dom", "react-router-dom"],
          "vendor-charts": ["recharts"],
          "vendor-supabase": ["@supabase/supabase-js"],
        },
      },
    },
  },
  resolve: {
    alias: {
      "@": resolve(clientDir, "./src"),
      "@shared": resolve(clientDir, "./src/shared"),
      "@features": resolve(clientDir, "./src/features"),
      "xlsx": resolve(clientDir, "./src/lib/xlsx.ts"),
    },
  },
  server: {
    port,
    host: "0.0.0.0",
    allowedHosts: [".opssolution.tech", "hrsystem.opssolution.tech", "13.229.227.173", "localhost", "127.0.0.1"],
    proxy: {
      "/api": {
        target: "http://localhost:4000",
        changeOrigin: true,
      },
      "/health": {
        target: "http://localhost:4000",
        changeOrigin: true,
      },
      "/iclock": {
        target: "http://localhost:4000",
        changeOrigin: true,
      },
    },
  },
  optimizeDeps: {
    include: ["react", "react-dom", "react-router-dom", "react-easy-crop", "@supabase/supabase-js"],
  },
  preview: {
    port,
    host: "0.0.0.0",
    allowedHosts: [".opssolution.tech", "hrsystem.opssolution.tech", "13.229.227.173", "localhost", "127.0.0.1"],
  },
});
