import path from "node:path";
import { defineWorkspace } from "vitest/config";

const raizProjeto = import.meta.dirname;

const aliases = {
  "@cliente": path.resolve(raizProjeto, "cliente", "src"),
  "@servidor": path.resolve(raizProjeto, "servidor"),
  "@compartilhado": path.resolve(raizProjeto, "compartilhado"),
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
      include: ["servidor/**/*.test.ts", "servidor/**/*.spec.ts"],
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
      setupFiles: ["./cliente/src/test/setup.ts"],
      include: [
        "cliente/src/**/*.test.ts",
        "cliente/src/**/*.test.tsx",
        "cliente/src/**/*.spec.ts",
        "cliente/src/**/*.spec.tsx",
      ],
      css: true,
    },
  },
]);
