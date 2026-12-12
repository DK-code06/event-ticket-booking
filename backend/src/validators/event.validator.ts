import { z } from "zod";
import { AppError } from "../utils/AppError";
import { parseWithValidation, validateUuidParam } from "../utils/validation";

export { validateUuidParam };

const dateField = z
  .union([z.string(), z.date()])
  .transform((val, ctx) => {
    const date = val instanceof Date ? val : new Date(val);
    if (Number.isNaN(date.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Must be a valid date/time",
      });
      return z.NEVER;
    }
    return date;
  });

const createEventSchema = z.object({
  eventCode: z
    .string({ error: "Event code is required" })
    .trim()
    .min(2, "Event code must be at least 2 characters")
    .max(50, "Event code must be at most 50 characters"),
  name: z
    .string({ error: "Event name is required" })
    .trim()
    .min(2, "Event name must be at least 2 characters")
    .max(150, "Event name must be at most 150 characters"),
  venue: z
    .string({ error: "Venue is required" })
    .trim()
    .min(2, "Venue must be at least 2 characters")
    .max(150, "Venue must be at most 150 characters"),
  category: z
    .string({ error: "Category is required" })
    .trim()
    .min(2, "Category must be at least 2 characters")
    .max(80, "Category must be at most 80 characters"),
  dateTime: dateField,
  ticketPrice: z.coerce
    .number({ error: "Ticket price must be a number" })
    .min(0, "Ticket price cannot be negative")
    .refine((val) => Number.isFinite(val), "Ticket price must be finite"),
  seatsAvailable: z
    .number({ error: "Available seats must be an integer" })
    .int("Available seats must be an integer")
    .min(0, "Available seats cannot be negative"),
});

const updateEventSchema = createEventSchema
  .partial()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "At least one field must be provided for update",
  });

const addSeatsSchema = z.object({
  seats: z
    .number({ error: "Seats must be an integer" })
    .int("Seats must be an integer")
    .min(1, "Seats to add must be at least 1"),
});

const optionalDateQuery = z
  .string()
  .trim()
  .min(1)
  .transform((val, ctx) => {
    const date = new Date(val);
    if (Number.isNaN(date.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Must be a valid date",
      });
      return z.NEVER;
    }
    return date;
  })
  .optional();

const searchQuerySchema = z.object({
  q: z.string().trim().min(1).optional(),
  name: z.string().trim().min(1).optional(),
  venue: z.string().trim().min(1).optional(),
  category: z.string().trim().min(1).optional(),
  startDate: optionalDateQuery,
  endDate: optionalDateQuery,
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  includePast: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
export type EventSearchQuery = z.infer<typeof searchQuerySchema>;

export const validateCreateEventInput = (payload: unknown): CreateEventInput =>
  parseWithValidation(createEventSchema, payload);

export const validateUpdateEventInput = (payload: unknown): UpdateEventInput =>
  parseWithValidation(updateEventSchema, payload);

export const validateAddSeatsInput = (payload: unknown): AddSeatsInput =>
  parseWithValidation(addSeatsSchema, payload);

export const validateEventSearchQuery = (payload: unknown): EventSearchQuery => {
  const parsed = parseWithValidation(searchQuerySchema, payload);

  if (
    parsed.minPrice !== undefined &&
    parsed.maxPrice !== undefined &&
    parsed.minPrice > parsed.maxPrice
  ) {
    throw new AppError(
      "minPrice cannot be greater than maxPrice",
      400,
      "VALIDATION_ERROR"
    );
  }

  if (
    parsed.startDate !== undefined &&
    parsed.endDate !== undefined &&
    parsed.startDate > parsed.endDate
  ) {
    throw new AppError(
      "startDate cannot be after endDate",
      400,
      "VALIDATION_ERROR"
    );
  }

  return parsed;
};
