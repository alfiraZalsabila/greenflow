import { createServer } from "node:http";

import { app } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./lib/logger.js";

const server = createServer(app);

server.listen(env.PORT, () => {
  logger.info(
    { port: env.PORT, env: env.NODE_ENV },
    "GREENFLOW API berjalan",
  );
});

let shuttingDown = false;

const shutdown = (signal: NodeJS.Signals) => {
  if (shuttingDown) return;
  shuttingDown = true;

  logger.info({ signal }, "menghentikan server");

  server.close((err) => {
    if (err) {
      logger.error({ err }, "gagal menghentikan server");
      process.exit(1);
    }
    process.exit(0);
  });

  setTimeout(() => {
    logger.error("penghentian melewati batas waktu, keluar paksa");
    process.exit(1);
  }, 10_000).unref();
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
