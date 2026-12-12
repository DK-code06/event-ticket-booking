import { Prisma } from "@prisma/client";
import { z } from "zod";
import { parseWithValidation } from "../utils/validation";

const bookTicketsSchema = z.object({
  tickets: z
    .number({ error: "Ticket quantity must be an integer" })
    .int("Ticket quantity must be an integer")
    .min(1, "Ticket quantity must be at least 1"),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;

export const validateBookTicketsInput = (payload: unknown): BookTicketsInput =>
  parseWithValidation(bookTicketsSchema, payload);

export const calculateBookingTotalPrice = (
  ticketPrice: Prisma.Decimal,
  tickets: number
): Prisma.Decimal => {
  return ticketPrice.mul(tickets).toDecimalPlaces(2);
};
