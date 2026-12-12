import { Prisma } from "@prisma/client";
import { AppError } from "../utils/AppError";
import {
  calculateBookingTotalPrice,
  validateBookTicketsInput,
} from "../validators/booking.validator";

describe("Booking Unit Tests", () => {
  describe("validateBookTicketsInput", () => {
    it("accepts integer ticket quantity >= 1", () => {
      expect(validateBookTicketsInput({ tickets: 1 })).toEqual({ tickets: 1 });
      expect(validateBookTicketsInput({ tickets: 4 })).toEqual({ tickets: 4 });
    });

    it("rejects zero, negative, decimal, missing, and string quantities", () => {
      expect(() => validateBookTicketsInput({ tickets: 0 })).toThrow(AppError);
      expect(() => validateBookTicketsInput({ tickets: -2 })).toThrow(AppError);
      expect(() => validateBookTicketsInput({ tickets: 1.5 })).toThrow(AppError);
      expect(() => validateBookTicketsInput({})).toThrow(AppError);
      expect(() => validateBookTicketsInput({ tickets: "2" })).toThrow(AppError);
    });
  });

  describe("calculateBookingTotalPrice", () => {
    it("calculates exact decimal total price without floating-point drift", () => {
      const total = calculateBookingTotalPrice(new Prisma.Decimal("19.99"), 3);
      expect(total.toFixed(2)).toBe("59.97");
    });
  });
});
