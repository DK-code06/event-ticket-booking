import { AppError } from "../utils/AppError";
import {
  validateAddSeatsInput,
  validateCreateEventInput,
  validateEventSearchQuery,
  validateUpdateEventInput,
  validateUuidParam,
} from "../validators/event.validator";

describe("Event Validators Unit Tests", () => {
  describe("validateCreateEventInput", () => {
    const validPayload = {
      eventCode: "EVT-2026-001",
      name: "Rock Concert",
      venue: "Madison Square Garden",
      category: "Music",
      dateTime: new Date(Date.now() + 86400000).toISOString(),
      ticketPrice: 99.5,
      seatsAvailable: 100,
    };

    it("accepts and normalizes valid event creation payload", () => {
      const result = validateCreateEventInput(validPayload);
      expect(result.eventCode).toBe("EVT-2026-001");
      expect(result.name).toBe("Rock Concert");
      expect(result.ticketPrice).toBe(99.5);
      expect(result.seatsAvailable).toBe(100);
      expect(result.dateTime).toBeInstanceOf(Date);
    });

    it("rejects missing required fields", () => {
      expect(() => validateCreateEventInput({ name: "Only Name" })).toThrow(AppError);
    });

    it("rejects negative ticketPrice or negative/decimal seatsAvailable", () => {
      expect(() =>
        validateCreateEventInput({ ...validPayload, ticketPrice: -10 })
      ).toThrow(AppError);

      expect(() =>
        validateCreateEventInput({ ...validPayload, seatsAvailable: -1 })
      ).toThrow(AppError);

      expect(() =>
        validateCreateEventInput({ ...validPayload, seatsAvailable: 5.5 })
      ).toThrow(AppError);
    });

    it("rejects invalid dateTime string", () => {
      expect(() =>
        validateCreateEventInput({ ...validPayload, dateTime: "not-a-date" })
      ).toThrow(AppError);
    });
  });

  describe("validateUpdateEventInput", () => {
    it("accepts partial update fields", () => {
      const result = validateUpdateEventInput({ name: "Updated Name", ticketPrice: 120 });
      expect(result).toEqual({ name: "Updated Name", ticketPrice: 120 });
    });

    it("rejects empty update payload", () => {
      expect(() => validateUpdateEventInput({})).toThrow(AppError);
    });
  });

  describe("validateAddSeatsInput", () => {
    it("accepts positive integer seats", () => {
      expect(validateAddSeatsInput({ seats: 25 })).toEqual({ seats: 25 });
    });

    it("rejects zero, negative, or decimal seats", () => {
      expect(() => validateAddSeatsInput({ seats: 0 })).toThrow(AppError);
      expect(() => validateAddSeatsInput({ seats: -5 })).toThrow(AppError);
      expect(() => validateAddSeatsInput({ seats: 2.5 })).toThrow(AppError);
    });
  });

  describe("validateEventSearchQuery", () => {
    it("parses date range and price range filters", () => {
      const query = validateEventSearchQuery({
        name: "Rock",
        venue: "Arena",
        category: "Music",
        minPrice: "10",
        maxPrice: "200",
        startDate: "2026-12-01T00:00:00.000Z",
        endDate: "2026-12-31T23:59:59.999Z",
      });

      expect(query.name).toBe("Rock");
      expect(query.minPrice).toBe(10);
      expect(query.maxPrice).toBe(200);
      expect(query.startDate).toBeInstanceOf(Date);
      expect(query.endDate).toBeInstanceOf(Date);
    });

    it("rejects invalid price range where minPrice > maxPrice", () => {
      expect(() =>
        validateEventSearchQuery({ minPrice: "200", maxPrice: "50" })
      ).toThrow(AppError);
    });
  });

  describe("validateUuidParam", () => {
    it("rejects invalid UUID format with 400 AppError", () => {
      expect(() => validateUuidParam("not-a-uuid")).toThrow(AppError);
      try {
        validateUuidParam("not-a-uuid");
      } catch (err) {
        expect((err as AppError).statusCode).toBe(400);
      }
    });
  });
});
