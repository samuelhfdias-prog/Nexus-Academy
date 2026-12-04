/** Entrada de DESENVOLVIMENTO (`pnpm dev`): frontend servido pelo Vite com HMR. */
import "dotenv/config";
import { logger } from "./logger";
import { startServer } from "./start";
import { setupVite } from "./vite";

startServer((app, server) => setupVite(app, server)).catch(err => {
  logger.fatal({ err }, "Falha ao iniciar o servidor de desenvolvimento");
  process.exit(1);
});
