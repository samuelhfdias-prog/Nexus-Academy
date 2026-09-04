import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  root: path.resolve(import.meta.dirname),
  test: {
    workspace: "vitest.workspace.ts",
    coverage: {
      provider: "v8",
      include: ["servidor/dominio/**/*.ts"],
      reporter: ["text", "html", "json-summary"],
      thresholds: {
        statements: 80,
        branches: 50,
        functions: 80,
        lines: 80,
      },
    },
  },
});
