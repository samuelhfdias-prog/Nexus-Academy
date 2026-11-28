/**
 * Guardas do design system: falham se padrões já corrigidos voltarem.
 * Rodam como testes comuns (pnpm test) e, portanto, no CI.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SRC = path.resolve(import.meta.dirname, "..");
const files: string[] = [];
(function walk(dir: string) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!["__tests__", "ui"].includes(e.name)) walk(p);
    } else if (/\.tsx?$/.test(e.name)) files.push(p);
  }
})(SRC);

function offenders(re: RegExp) {
  return files.flatMap(f =>
    fs
      .readFileSync(f, "utf8")
      .split("\n")
      .flatMap((line, i) =>
        re.test(line) ? [`${path.relative(SRC, f)}:${i + 1}`] : []
      )
  );
}

describe("design system", () => {
  it("não usa classes de peso inexistentes no Tailwind v4 (font-500…font-900)", () => {
    // Essas classes não geram CSS: o texto saía no peso normal (281 ocorrências antes).
    expect(offenders(/(?<![\w-])font-[1-9]00(?![\w-])/)).toEqual([]);
  });

  it("não usa cores hex arbitrárias em classes; use os tokens (bg-brand-700, text-muted-foreground…)", () => {
    expect(
      offenders(
        /(?:bg|text|border|ring|from|to|via|fill|stroke)-\[#[0-9a-fA-F]{3,8}\]/
      )
    ).toEqual([]);
  });

  it("não bloqueia o zoom no viewport (WCAG 1.4.4)", () => {
    const html = fs.readFileSync(path.resolve(SRC, "../index.html"), "utf8");
    expect(html).not.toMatch(/maximum-scale|user-scalable\s*=\s*no/);
  });
});
