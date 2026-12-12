import { Request, Response } from "express";
import { authService } from "../services/auth.service";
import { AppError } from "../utils/AppError";
import { validateLoginInput, validateRegisterInput } from "../validators/auth.validator";

export const register = async (req: Request, res: Response): Promise<void> => {
  const input = validateRegisterInput(req.body);
  const result = await authService.registerCustomer(input);
  res.status(201).json(result);
};

export const registerAdmin = async (req: Request, res: Response): Promise<void> => {
  const setupKeyHeader = req.headers["x-admin-setup-key"];
  const setupKey = Array.isArray(setupKeyHeader) ? setupKeyHeader[0] : setupKeyHeader;
  const input = validateRegisterInput(req.body);
  const result = await authService.registerAdmin(input, setupKey);
  res.status(201).json(result);
};

export const login = async (req: Request, res: Response): Promise<void> => {
  const input = validateLoginInput(req.body);
  const result = await authService.login(input);
  res.status(200).json(result);
};

export const getMe = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw new AppError("Authentication required", 401, "UNAUTHORIZED");
  }
  const user = await authService.getProfile(req.user.id);
  res.status(200).json({ user });
};

export const adminCheck = async (_req: Request, res: Response): Promise<void> => {
  res.status(200).json({ status: "ok", role: "ADMIN" });
};
