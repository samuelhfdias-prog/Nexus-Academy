import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig, type Plugin } from "vite";
/**
 * Injeta o script do Umami somente se VITE_ANALYTICS_ENDPOINT estiver definido.
 * Antes, o placeholder literal "%VITE_ANALYTICS_ENDPOINT%" gerava 400 em toda página.
 */
function analyticsPlugin(): Plugin {
  return {
    name: "nexus-analytics",
    transformIndexHtml() {
      const endpoint = process.env.VITE_ANALYTICS_ENDPOINT;
      const websiteId = process.env.VITE_ANALYTICS_WEBSITE_ID;
      if (!endpoint || !websiteId) return [];
      return [
        {
          tag: "script",
          attrs: { defer: true, src: `${endpoint.replace(/\/+$/, "")}/umami`, "data-website-id": websiteId },
          injectTo: "body",
        },
      ];
    },
  };
}

const plugins = [react(), tailwindcss(), analyticsPlugin()];

export default defineConfig({
  plugins,
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
      "@assets": path.resolve(import.meta.dirname, "attached_assets"),
    },
  },
  envDir: path.resolve(import.meta.dirname),
  root: path.resolve(import.meta.dirname, "client"),
  publicDir: path.resolve(import.meta.dirname, "client", "public"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
  },
  server: {
    host: true,
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
  },
});
