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
          attrs: {
            defer: true,
            src: `${endpoint.replace(/\/+$/, "")}/umami`,
            "data-website-id": websiteId,
          },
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
    },
  },
  envDir: path.resolve(import.meta.dirname),
  root: path.resolve(import.meta.dirname, "client"),
  publicDir: path.resolve(import.meta.dirname, "client", "public"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
    rollupOptions: {
      output: {
        /**
         * Bibliotecas grandes em pacotes próprios: mudam pouco (cache longo) e
         * só os gráficos (recharts) ficam fora das páginas que não os usam.
         */
        manualChunks(id) {
          // Helpers e utilitários usados por todos: no pacote base. Sem isso o
          // Rollup os coloca no pacote de gráficos e a Home passa a baixá-lo.
          if (id.includes("commonjsHelpers")) return "react";
          if (
            /[\\/]node_modules[\\/](clsx|react-is|use-sync-external-store|tailwind-merge)[\\/]/.test(
              id
            )
          )
            return "react";
          if (!id.includes("node_modules")) return;
          if (/[\\/](recharts|d3-[^\\/]+|victory-vendor)[\\/]/.test(id))
            return "charts";
          if (/[\\/]@radix-ui[\\/]/.test(id)) return "radix";
          if (/[\\/](react|react-dom|scheduler|wouter)[\\/]/.test(id))
            return "react";
          if (/[\\/](@trpc|@tanstack|superjson)[\\/]/.test(id)) return "data";
        },
      },
    },
  },
  server: {
    host: true,
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
  },
});
