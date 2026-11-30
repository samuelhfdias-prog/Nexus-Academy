import net from "node:net";
import type { Express } from "express";
import type { Server } from "node:http";
import { createApp } from "./app";
import { logger } from "./logger";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => server.close(() => resolve(true)));
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) return port;
  }
  throw new Error(`Nenhuma porta livre a partir de ${startPort}`);
}

/** Sobe o servidor HTTP. `setupClient` define como o frontend é servido (Vite em dev, estáticos em produção). */
export async function startServer(
  setupClient: (app: Express, server: Server) => void | Promise<void>
) {
  const { app, server } = await createApp();
  await setupClient(app, server);

  const preferredPort = parseInt(process.env.PORT || "3000");
  // Em produção, falhar é melhor que escutar silenciosamente em outra porta.
  const port =
    process.env.NODE_ENV === "production"
      ? preferredPort
      : await findAvailablePort(preferredPort);
  if (port !== preferredPort)
    logger.warn(`Porta ${preferredPort} ocupada; usando ${port}`);

  server.listen(port, () =>
    logger.info(`Servidor em http://localhost:${port}/`)
  );

  // Encerramento limpo (deploys, Ctrl+C): para de aceitar conexões e sai.
  const shutdown = (signal: string) => {
    logger.info({ signal }, "Encerrando servidor");
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}
