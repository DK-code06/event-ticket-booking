import { Prisma } from "@prisma/client";
import { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/AppError";

interface SyntaxErrorWithBody extends SyntaxError {
  status?: number;
  type?: string;
}

export const errorHandler = (
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        message: err.message,
        code: err.code,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    });
    return;
  }

  const syntaxErr = err as SyntaxErrorWithBody;
  if (err instanceof SyntaxError && (syntaxErr.status === 400 || syntaxErr.type === "entity.parse.failed")) {
    res.status(400).json({
      error: {
        message: "Invalid JSON payload",
        code: "INVALID_JSON",
      },
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      res.status(409).json({
        error: {
          message: "A record with this unique value already exists",
          code: "CONFLICT",
        },
      });
      return;
    }

    if (err.code === "P2025") {
      res.status(404).json({
        error: {
          message: "Requested resource not found",
          code: "NOT_FOUND",
        },
      });
      return;
    }
  }

  if (process.env.NODE_ENV !== "test") {
    console.error(err);
  }

  res.status(500).json({
    error: {
      message: "Internal server error",
      code: "INTERNAL_SERVER_ERROR",
    },
  });
};
