/* global process, console */
/**
 * Gera .vercel/output (Build Output API v3) para o MODO DEMONSTRAÇÃO na Vercel.
 *
 *  - static/: frontend (vite build), assets com cache imutável;
 *  - functions/api.func: Express (server/vercel.ts) empacotado com esbuild;
 *    dependências nativas (bcrypt, libsql) copiadas via @vercel/nft.
 *
 * A Vercel usa .vercel/output diretamente quando o build o produz.
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { build } from "esbuild";
import { nodeFileTrace } from "@vercel/nft";

const root = process.cwd();
const out = path.join(root, ".vercel/output");
const stage = path.join(root, ".vercel-fn");
const fnDir = path.join(out, "functions/api.func");

fs.rmSync(out, { recursive: true, force: true });
fs.rmSync(stage, { recursive: true, force: true });

// 1) Frontend
execSync("pnpm exec vite build", {
  stdio: "inherit",
  env: {
    ...process.env,
    VITE_DEMO_MODE: process.env.NEXUS_MODE === "production" ? "0" : "1",
    // Sem DEMO_PASSWORD, a senha padrão (pública) é exibida no aviso do site.
    VITE_DEMO_SHOW_CREDENTIALS: process.env.DEMO_PASSWORD ? "0" : "1",
  },
});
fs.cpSync(path.join(root, "dist/public"), path.join(out, "static"), {
  recursive: true,
});

// 2) Função: bundle + arquivos de dados ao lado (import.meta.dirname)
await build({
  entryPoints: ["server/vercel.ts"],
  outfile: path.join(stage, "index.mjs"),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  packages: "external",
  logLevel: "info",
});
fs.cpSync(path.join(root, "server/data"), path.join(stage, "data"), {
  recursive: true,
});
fs.cpSync(path.join(root, "drizzle"), path.join(stage, "drizzle"), {
  recursive: true,
  filter: src => !src.endsWith(".ts"),
});

// 3) Rastreia node_modules necessários e copia preservando symlinks (pnpm)
const { fileList } = await nodeFileTrace([path.join(stage, "index.mjs")], {
  base: root,
});
const extra = [];
for (const dir of ["data", "drizzle"])
  for (const f of fs.readdirSync(path.join(stage, dir), { recursive: true }))
    extra.push(path.relative(root, path.join(stage, dir, f)));
let copied = 0;
for (const rel of new Set([...fileList, ...extra])) {
  const src = path.join(root, rel);
  const dest = path.join(fnDir, rel);
  const st = fs.lstatSync(src);
  if (st.isDirectory()) continue;
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (st.isSymbolicLink()) {
    if (!fs.existsSync(dest)) fs.symlinkSync(fs.readlinkSync(src), dest);
  } else {
    fs.copyFileSync(src, dest);
  }
  copied++;
}
fs.writeFileSync(
  path.join(fnDir, ".vc-config.json"),
  JSON.stringify(
    {
      runtime: "nodejs22.x",
      handler: path.relative(root, path.join(stage, "index.mjs")),
      launcherType: "Nodejs",
      shouldAddHelpers: false,
      supportsResponseStreaming: true,
      maxDuration: 30,
    },
    null,
    2
  )
);

// 4) Rotas
const SECURITY_HEADERS = {
  "content-security-policy": [
    "default-src 'self'",
    "base-uri 'self'",
    "font-src 'self' https://fonts.gstatic.com data:",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "img-src 'self' data: blob:",
    "object-src 'none'",
    "script-src 'self'",
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "connect-src 'self'",
  ].join(";"),
  "strict-transport-security": "max-age=15552000; includeSubDomains",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "no-referrer",
};
fs.writeFileSync(
  path.join(out, "config.json"),
  JSON.stringify(
    {
      version: 3,
      routes: [
        // A CDN serve o HTML; o helmet do Express só cobre /api. Mesma política.
        { src: "^/(.*)$", headers: SECURITY_HEADERS, continue: true },
        {
          src: "^/assets/(.*)$",
          headers: { "cache-control": "public, max-age=31536000, immutable" },
          continue: true,
        },
        { src: "^/(api/.*|healthz)$", dest: "/api" },
        { handle: "filesystem" },
        {
          src: "^/(.*)$",
          dest: "/index.html",
          headers: { "cache-control": "no-cache" },
        },
      ],
    },
    null,
    2
  )
);
console.log(`✔ .vercel/output gerado (${copied} arquivos na função)`);
