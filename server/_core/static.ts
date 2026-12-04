import express, { type Express } from "express";
import fs from "node:fs";
import path from "node:path";
import { logger } from "./logger";

/**
 * Serve o frontend compilado (dist/public) em produção.
 *
 * Separado de vite.ts de propósito: o build de produção não pode importar o
 * Vite nem plugins de build (são devDependencies e não existem na imagem).
 *
 * Cache: arquivos em /assets têm hash no nome → imutáveis por 1 ano.
 * index.html sempre revalidado → um deploy novo chega aos usuários na hora.
 */
export function serveStatic(app: Express) {
  const distPath = path.resolve(import.meta.dirname, "public");
  if (!fs.existsSync(distPath)) {
    logger.error(
      { distPath },
      "Build do cliente não encontrado; rode `pnpm build`"
    );
  }

  app.use(
    "/assets",
    express.static(path.join(distPath, "assets"), {
      immutable: true,
      maxAge: "1y",
      fallthrough: false,
    })
  );
  app.use(express.static(distPath, { index: false, maxAge: "1h" }));

  // Rotas do SPA: qualquer outra URL devolve o index.html.
  app.use("*", (_req, res) => {
    res.set("Cache-Control", "no-cache");
    res.sendFile(path.resolve(distPath, "index.html"));
  });
}
