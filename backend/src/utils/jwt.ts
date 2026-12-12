import jwt, { SignOptions } from "jsonwebtoken";
import { env } from "../config/env";
import { AuthenticatedUser } from "../types";
import { AppError } from "./AppError";

export const signToken = (payload: AuthenticatedUser): string => {
  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
  };
  return jwt.sign(payload, env.JWT_SECRET, options);
};

export const verifyToken = (token: string): AuthenticatedUser => {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as jwt.JwtPayload & AuthenticatedUser;
    if (!decoded.id || !decoded.email || !decoded.role) {
      throw new AppError("Invalid authentication token", 401, "UNAUTHORIZED");
    }
    return {
      id: decoded.id,
      email: decoded.email,
      role: decoded.role,
    };
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    throw new AppError("Invalid or expired authentication token", 401, "UNAUTHORIZED");
  }
};
