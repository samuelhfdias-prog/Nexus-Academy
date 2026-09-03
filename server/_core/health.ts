import { sql } from "drizzle-orm";
import type { Express, Request, Response } from "express";

import { getDb } from "../db";
import { getCorrelationIdFromRequest, logger } from "./logger";

export function registerHealthRoute(app: Express) {
  app.get("/saude", async (req: Request, res: Response) => {
    const correlationId = getCorrelationIdFromRequest(req);

    try {
      const db = await getDb();
      await db.run(sql.raw("SELECT 1"));

      res.status(200).json({
        status: "ok",
        processo: "ok",
        banco: "ok",
        uptimeSegundos: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
        correlationId,
      });
    } catch (error) {
      logger.error({ correlationId, error }, "Healthcheck falhou");
      res.status(503).json({
        status: "degradado",
        processo: "ok",
        banco: "indisponivel",
        uptimeSegundos: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
        correlationId,
      });
    }
  });
}
