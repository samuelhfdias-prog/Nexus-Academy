import express, { type Express } from "express";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { resetDbForTests } from "../db";
import {
  configureHttpSecurity,
  createAuthRateLimiter,
} from "./httpSecurity";
import { createApp } from "./index";

let tempDir = "";
const originalDatabaseUrl = process.env.DATABASE_URL;

function toLibsqlFileUrl(filePath: string) {
  return `file:${filePath.replace(/\\/g, "/")}`;
}

async function listen(app: Express) {
  const server = createServer(app);
  await new Promise<void>(resolve => {
    server.listen(0, resolve);
  });

  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Servidor de teste sem porta TCP");
  }

  return {
    baseUrl: `http://127.0.0.1:${(address as AddressInfo).port}`,
    server,
  };
}

async function close(server: Server) {
  await new Promise<void>((resolve, reject) => {
    server.close(error => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
}

afterEach(async () => {
  resetDbForTests();
  process.env.DATABASE_URL = originalDatabaseUrl;
  if (tempDir) {
    await new Promise(resolve => setTimeout(resolve, 25));
    await rm(tempDir, { recursive: true, force: true }).catch(
      (error: NodeJS.ErrnoException) => {
        if (error.code !== "EBUSY" && error.code !== "EPERM") {
          throw error;
        }
      }
    );
    tempDir = "";
  }
});

describe("segurança HTTP", () => {
  it("aplica headers de segurança, CORS explícito e limite por IP no login", async () => {
    const app = express();
    configureHttpSecurity(app);
    app.use("/login", createAuthRateLimiter({ limit: 2, windowMs: 60_000 }));
    app.get("/ping", (_req, res) => res.json({ ok: true }));
    app.post("/login", (_req, res) => res.json({ ok: true }));

    const { baseUrl, server } = await listen(app);

    try {
      const requestInit = {
        headers: { Origin: "http://localhost:5173" },
        method: "POST",
      } satisfies RequestInit;

      const first = await fetch(`${baseUrl}/login`, requestInit);
      const second = await fetch(`${baseUrl}/login`, requestInit);
      const third = await fetch(`${baseUrl}/login`, requestInit);
      const alternativeDevPort = await fetch(`${baseUrl}/ping`, {
        headers: { Origin: "http://localhost:3001" },
      });

      expect(first.status).toBe(200);
      expect(second.status).toBe(200);
      expect(third.status).toBe(429);
      expect(alternativeDevPort.status).toBe(200);
      expect(first.headers.get("x-content-type-options")).toBe("nosniff");
      expect(first.headers.get("access-control-allow-origin")).toBe(
        "http://localhost:5173"
      );
      expect(alternativeDevPort.headers.get("access-control-allow-origin")).toBe(
        "http://localhost:3001"
      );
    } finally {
      await close(server);
    }
  });

  it("responde GET /saude com estado do processo e do banco", async () => {
    tempDir = await mkdtemp(path.join(tmpdir(), "nexus-academic-saude-"));
    process.env.DATABASE_URL = toLibsqlFileUrl(path.join(tempDir, "sqlite.db"));
    resetDbForTests();

    const { baseUrl, server } = await listen(createApp());

    try {
      const response = await fetch(`${baseUrl}/saude`, {
        headers: { "x-correlation-id": "teste-saude" },
      });
      const body = (await response.json()) as {
        banco: string;
        correlationId: string;
        processo: string;
        status: string;
      };

      expect(response.status).toBe(200);
      expect(body).toMatchObject({
        banco: "ok",
        correlationId: "teste-saude",
        processo: "ok",
        status: "ok",
      });
    } finally {
      await close(server);
    }
  });
});
