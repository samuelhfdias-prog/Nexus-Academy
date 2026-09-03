import path from "node:path";
import { defineWorkspace } from "vitest/config";

const raizProjeto = import.meta.dirname;

const aliases = {
  "@": path.resolve(raizProjeto, "client", "src"),
  "@shared": path.resolve(raizProjeto, "shared"),
  "@assets": path.resolve(raizProjeto, "attached_assets"),
};

export default defineWorkspace([
  {
    resolve: {
      alias: aliases,
    },
    test: {
      name: "servidor",
      environment: "node",
      include: ["server/**/*.test.ts", "server/**/*.spec.ts"],
    },
  },
  {
    resolve: {
      alias: aliases,
    },
    test: {
      name: "cliente",
      environment: "jsdom",
      globals: true,
      setupFiles: ["./client/src/test/setup.ts"],
      include: [
        "client/src/**/*.test.ts",
        "client/src/**/*.test.tsx",
        "client/src/**/*.spec.ts",
        "client/src/**/*.spec.tsx",
      ],
      css: true,
    },
  },
]);
