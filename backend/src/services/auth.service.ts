import crypto from "crypto";
import { User, UserRole } from "@prisma/client";
import { env } from "../config/env";
import { userRepository } from "../repositories/user.repository";
import { AppError } from "../utils/AppError";
import { signToken } from "../utils/jwt";
import { hashPassword, verifyPassword } from "../utils/password";
import { LoginInput, RegisterInput } from "../validators/auth.validator";

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: Date;
}

export interface AuthResponse {
  token: string;
  user: PublicUser;
}

const toPublicUser = (user: User): PublicUser => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
});

const isSetupKeyValid = (providedKey: string | undefined): boolean => {
  if (!providedKey) {
    return false;
  }
  const expected = Buffer.from(env.ADMIN_SETUP_KEY, "utf8");
  const actual = Buffer.from(providedKey, "utf8");
  if (expected.length !== actual.length) {
    return false;
  }
  return crypto.timingSafeEqual(expected, actual);
};

export class AuthService {
  async registerCustomer(input: RegisterInput): Promise<AuthResponse> {
    return this.createAccount(input, UserRole.CUSTOMER);
  }

  async registerAdmin(
    input: RegisterInput,
    setupKey: string | undefined
  ): Promise<AuthResponse> {
    if (!isSetupKeyValid(setupKey)) {
      throw new AppError("Forbidden: invalid admin setup key", 403, "FORBIDDEN");
    }
    return this.createAccount(input, UserRole.ADMIN);
  }

  private async createAccount(
    input: RegisterInput,
    role: UserRole
  ): Promise<AuthResponse> {
    const existing = await userRepository.findByEmail(input.email);
    if (existing) {
      throw new AppError("Email is already registered", 409, "EMAIL_ALREADY_EXISTS");
    }

    const passwordHash = await hashPassword(input.password);
    const created = await userRepository.create({
      name: input.name,
      email: input.email,
      passwordHash,
      role,
    });

    const token = signToken({
      id: created.id,
      email: created.email,
      role: created.role,
    });

    return {
      token,
      user: toPublicUser(created),
    };
  }

  async login(input: LoginInput): Promise<AuthResponse> {
    const user = await userRepository.findByEmail(input.email);
    if (!user) {
      throw new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");
    }

    const matches = await verifyPassword(input.password, user.passwordHash);
    if (!matches) {
      throw new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");
    }

    const token = signToken({
      id: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      token,
      user: toPublicUser(user),
    };
  }

  async getProfile(userId: string): Promise<PublicUser> {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new AppError("User not found", 404, "USER_NOT_FOUND");
    }
    return toPublicUser(user);
  }
}

export const authService = new AuthService();
