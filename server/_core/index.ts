/** Entrada de PRODUÇÃO (dist/index.js). Não importa nada do Vite. */
import "dotenv/config";
import { logger } from "./logger";
import { startServer } from "./start";
import { serveStatic } from "./static";

startServer(app => serveStatic(app)).catch(err => {
  logger.fatal({ err }, "Falha ao iniciar o servidor");
  process.exit(1);
});
