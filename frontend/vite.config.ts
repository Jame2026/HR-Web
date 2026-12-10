import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import AutoImport from "unplugin-auto-import/vite";
// import { readdyJsxRuntimeProxyPlugin } from "./vite.jsx-runtime-proxy";


const clientDir = import.meta.dirname || resolve(process.cwd(), "client");

const base = process.env.BASE_PATH || "/";
const port = Number(process.env.PORT) || 3000;
const isPreview = process.env.IS_PREVIEW ? true : false;

const tunnelUrl = process.env.VITE_TUNNEL_URL || "";
const tunnelHost = (() => {
  try {
    return tunnelUrl ? new URL(tunnelUrl).hostname : "";
  } catch {
    return "";
  }
})();
const tunnelHmr = tunnelHost
  ? { hmr: { protocol: "wss", clientPort: 443 } }
  : {};

// Public browser configuration is supplied at build time, independently of Git.
export default defineConfig(() => {
  return {
    // Read shared VITE_* settings from the monorepo root .env file.
    envDir: resolve(clientDir, ".."),
    define: {
      __BASE_PATH__: JSON.stringify(base),
      __IS_PREVIEW__: JSON.stringify(isPreview),
      __READDY_PROJECT_ID__: JSON.stringify(process.env.PROJECT_ID || ""),
      __READDY_VERSION_ID__: JSON.stringify(process.env.VERSION_ID || ""),
      __READDY_AI_DOMAIN__: JSON.stringify(process.env.READDY_AI_DOMAIN || ""),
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
      ...tunnelHmr,
      allowedHosts: [
        ".opssolution.tech",
        "hrsystem.opssolution.tech",
        "13.229.227.173",
        "localhost",
        "127.0.0.1",
        // Ngrok tunnels used for external testing.
        ".ngrok-free.dev",
        ".ngrok-free.app",
        ".ngrok.io",
        "rice-opposing-affecting.ngrok-free.dev",
        // Zrok share used for external testing.
        ".shares.zrok.io",
        ...(tunnelHost ? [tunnelHost] : []),
      ],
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
      include: ["react", "react-dom", "react-router-dom", "react-easy-crop"],
    },
    preview: {
      port,
      host: "0.0.0.0",
      allowedHosts: [
        ".opssolution.tech",
        "hrsystem.opssolution.tech",
        "13.229.227.173",
        "localhost",
        "127.0.0.1",
        ".ngrok-free.dev",
        ".ngrok-free.app",
        ".ngrok.io",
        "rice-opposing-affecting.ngrok-free.dev",
        ".shares.zrok.io",
      ],
    },
  };
});
