import { z } from "zod";
import { AppError } from "./AppError";

export const parseWithValidation = <T>(schema: z.ZodType<T>, payload: unknown): T => {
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

const uuidSchema = z.string().uuid("Invalid ID format");

export const validateUuidParam = (value: unknown): string => {
  return parseWithValidation(uuidSchema, value);
};
