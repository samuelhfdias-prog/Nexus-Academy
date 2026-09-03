import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

const trackedPathBlocklist = [
  /^\.env(?!\.example$)(?:$|\.)/,
  /^dist\//,
  /^\.manus-logs\//,
  /^tmp\//,
  /^\.pnpm-store\//,
  /^client\/public\/__manus__\//,
  /(^|\/)sqlite\.db$/,
  /\.(db|sqlite|sqlite3)$/,
];

describe("repositório seguro", () => {
  it("não versiona segredos, banco local ou artefatos gerados", () => {
    const trackedFiles = execFileSync("git", ["ls-files"], {
      cwd: process.cwd(),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    })
      .split(/\r?\n/)
      .filter(Boolean)
      .map(file => file.replace(/\\/g, "/"));

    const blockedFiles = trackedFiles.filter(file =>
      trackedPathBlocklist.some(pattern => pattern.test(file))
    );

    expect(blockedFiles).toEqual([]);
  });
});
