import { User, UserRole } from "@prisma/client";
import { prisma } from "../config/prisma";

export interface CreateUserRecord {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
}

export class UserRepository {
  async findByEmail(email: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { email } });
  }

  async findById(id: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { id } });
  }

  async create(data: CreateUserRecord): Promise<User> {
    return prisma.user.create({ data });
  }
}

export const userRepository = new UserRepository();
