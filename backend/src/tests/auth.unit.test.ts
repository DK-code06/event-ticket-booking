import { Request, Response } from "express";
import { UserRole } from "@prisma/client";
import { hashPassword, verifyPassword } from "../utils/password";
import { signToken, verifyToken } from "../utils/jwt";
import { authenticate, authorize } from "../middleware/auth.middleware";
import { AppError } from "../utils/AppError";

describe("Auth Unit Tests", () => {
  describe("Password hashing utilities", () => {
    it("hashes a password with bcrypt and never returns plain text", async () => {
      const hash = await hashPassword("StrongPass123!");
      expect(hash).not.toBe("StrongPass123!");
      expect(hash.startsWith("$2")).toBe(true);
    });

    it("verifies matching and non-matching passwords accurately", async () => {
      const hash = await hashPassword("StrongPass123!");
      await expect(verifyPassword("StrongPass123!", hash)).resolves.toBe(true);
      await expect(verifyPassword("WrongPass123!", hash)).resolves.toBe(false);
    });
  });

  describe("JWT utilities", () => {
    it("signs and verifies a JWT payload with user id, email, and role", () => {
      const token = signToken({
        id: "user-123",
        email: "alice@example.com",
        role: UserRole.CUSTOMER,
      });
      const decoded = verifyToken(token);
      expect(decoded).toEqual(
        expect.objectContaining({
          id: "user-123",
          email: "alice@example.com",
          role: UserRole.CUSTOMER,
        })
      );
    });

    it("throws AppError 401 for an invalid token", () => {
      expect(() => verifyToken("invalid.jwt.token")).toThrow(AppError);
      try {
        verifyToken("invalid.jwt.token");
      } catch (err) {
        expect((err as AppError).statusCode).toBe(401);
      }
    });
  });

  describe("authenticate & authorize middleware", () => {
    const mockRes = () => ({}) as Response;

    it("rejects requests missing Authorization Bearer header with 401", () => {
      const req = { headers: {} } as Request;
      const next = jest.fn();

      authenticate(req, mockRes(), next);

      expect(next).toHaveBeenCalledWith(expect.any(AppError));
      const err = next.mock.calls[0][0] as AppError;
      expect(err.statusCode).toBe(401);
    });

    it("attaches user to req and calls next() for valid Bearer token", () => {
      const token = signToken({
        id: "admin-1",
        email: "admin@example.com",
        role: UserRole.ADMIN,
      });
      const req = { headers: { authorization: `Bearer ${token}` } } as Request;
      const next = jest.fn();

      authenticate(req, mockRes(), next);

      expect(next).toHaveBeenCalledWith();
      expect(req.user).toEqual({
        id: "admin-1",
        email: "admin@example.com",
        role: UserRole.ADMIN,
      });
    });

    it("rejects users without required role with 403", () => {
      const req = {
        user: { id: "u-1", email: "c@example.com", role: UserRole.CUSTOMER },
      } as Request;
      const next = jest.fn();

      authorize(UserRole.ADMIN)(req, mockRes(), next);

      expect(next).toHaveBeenCalledWith(expect.any(AppError));
      const err = next.mock.calls[0][0] as AppError;
      expect(err.statusCode).toBe(403);
    });

    it("allows users with required role", () => {
      const req = {
        user: { id: "a-1", email: "a@example.com", role: UserRole.ADMIN },
      } as Request;
      const next = jest.fn();

      authorize(UserRole.ADMIN)(req, mockRes(), next);

      expect(next).toHaveBeenCalledWith();
    });
  });
});
