import { Request, Response } from "express";
import { prisma } from "../config/prisma";

export const getHealth = async (_req: Request, res: Response): Promise<void> => {
  await prisma.$queryRaw`SELECT 1`;
  res.status(200).json({
    status: "ok",
    database: "connected",
    timestamp: new Date().toISOString(),
  });
};
