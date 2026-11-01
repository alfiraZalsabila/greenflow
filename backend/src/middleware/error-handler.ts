import type { ErrorRequestHandler } from "express";

import { AppError } from "../lib/errors.js";

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const appError = err instanceof AppError ? err : AppError.internal(err);

  if (!(err instanceof AppError)) {
    req.log.error({ err }, "galat tak tertangani");
  }

  res.status(appError.status).json({
    error: {
      code: appError.code,
      message: appError.message,
      ...(appError.details ? { details: appError.details } : {}),
    },
  });
};
