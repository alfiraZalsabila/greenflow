import express from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";

import { logger } from "./lib/logger.js";
import { errorHandler } from "./middleware/error-handler.js";
import { notFound } from "./middleware/not-found.js";
import { healthHandler } from "./routes/health.js";

export const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1);

app.use(pinoHttp({ logger }));
app.use(helmet());
app.use(express.json({ limit: "100kb", type: "application/json" }));

app.get("/healthz", healthHandler);
app.get("/api/v1/healthz", healthHandler);

app.use(notFound);
app.use(errorHandler);
