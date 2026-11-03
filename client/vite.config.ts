import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import AutoImport from "unplugin-auto-import/vite";
// import { readdyJsxRuntimeProxyPlugin } from "./vite.jsx-runtime-proxy";


const clientDir = import.meta.dirname || resolve(process.cwd(), "client");

const base = process.env.BASE_PATH || "/";
const port = Number(process.env.PORT) || 3000;
const isPreview = process.env.IS_PREVIEW ? true : false;
//const proxyPlugins = isPreview ? [readdyJsxRuntimeProxyPlugin()] : [];

// Public browser configuration is supplied at build time, independently of Git.
export default defineConfig(({ mode }) => {
  const rootDir = resolve(clientDir, "..");
  const configEnv = {
    ...loadEnv(mode, rootDir, ""),
    ...loadEnv(mode, resolve(rootDir, "server"), ""),
    ...process.env,
  };
  const activeSupabaseUrl = configEnv.VITE_PUBLIC_SUPABASE_URL || configEnv.SUPABASE_URL;
  const activeSupabaseAnonKey =
    configEnv.VITE_PUBLIC_SUPABASE_ANON_KEY ||
    configEnv.SUPABASE_ANON_KEY ||
    configEnv.SUPABASE_PUBLISHABLE_KEY;
  if (!activeSupabaseUrl || !activeSupabaseAnonKey) {
    throw new Error("Set VITE_PUBLIC_SUPABASE_URL and VITE_PUBLIC_SUPABASE_ANON_KEY before starting or building the client");
  }

  return {
    // Load .env.docker from the monorepo root so VITE_* vars defined in root .env.docker are available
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
      dedupe: ["react", "react-dom"],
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
        "/api-docs": {
          target: "http://localhost:4000",
          changeOrigin: true,
        },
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
  };
});
