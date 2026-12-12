import { z } from "zod";
import { AppError } from "../utils/AppError";

const registerSchema = z.object({
  name: z
    .string({ error: "Name is required" })
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be at most 100 characters"),
  email: z
    .string({ error: "Email is required" })
    .trim()
    .email("Must be a valid email address")
    .transform((val) => val.toLowerCase()),
  password: z
    .string({ error: "Password is required" })
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password must be at most 128 characters"),
});

const loginSchema = z.object({
  email: z
    .string({ error: "Email is required" })
    .trim()
    .email("Must be a valid email address")
    .transform((val) => val.toLowerCase()),
  password: z
    .string({ error: "Password is required" })
    .min(1, "Password is required"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

const parseWithValidation = <T>(schema: z.ZodType<T>, payload: unknown): T => {
  const result = schema.safeParse(payload);
  if (!result.success) {
    throw new AppError(
      "Validation failed",
      400,
      "VALIDATION_ERROR",
      result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      }))
    );
  }
  return result.data;
};

export const validateRegisterInput = (payload: unknown): RegisterInput =>
  parseWithValidation(registerSchema, payload);

export const validateLoginInput = (payload: unknown): LoginInput =>
  parseWithValidation(loginSchema, payload);
