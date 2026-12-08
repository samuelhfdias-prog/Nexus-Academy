/**
 * Entrada serverless (Vercel, Build Output API).
 *
 * O frontend é servido como estático pela CDN; esta função só atende /api e
 * /healthz. Modos: ver server/vercel-env.ts.
 */
// Precisa ser o primeiro import: define padrões antes de env.ts ser avaliado.
import { isProductionMode } from "./vercel-env";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Express } from "express";
import { createApp } from "./_core/app";
import { getDb } from "./db/client";
import { migrate } from "drizzle-orm/libsql/migrator";
import { prepareDemoDatabase } from "./demo";

let ready: Promise<Express> | null = null;

async function init(): Promise<Express> {
  const db = await getDb();
  if (!db) throw new Error("Banco indisponível");
  const migrationsFolder =
    process.env.MIGRATIONS_DIR ?? path.resolve(import.meta.dirname, "drizzle");
  if (isProductionMode) await migrate(db, { migrationsFolder });
  else await prepareDemoDatabase(db, migrationsFolder);
  const { app } = await createApp();
  return app;
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
) {
  try {
    ready ??= init();
    const app = await ready;
    app(req as never, res as never);
  } catch (err) {
    ready = null;
    console.error("[vercel] falha na inicialização", err);
    res.statusCode = 500;
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ error: "Falha ao iniciar o servidor" }));
  }
}
