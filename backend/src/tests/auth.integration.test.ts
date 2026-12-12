import request from "supertest";
import { UserRole } from "@prisma/client";
import { app } from "../app";
import { env } from "../config/env";
import { prisma } from "../config/prisma";

describe("Authentication & Authorization Integration Tests", () => {
  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  describe("POST /api/auth/register", () => {
    it("registers a new customer with hashed password and returns JWT without passwordHash", async () => {
      const res = await request(app).post("/api/auth/register").send({
        name: "Alice Johnson",
        email: "Alice@Example.com ",
        password: "Password123!",
      });

      expect(res.status).toBe(201);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toEqual(
        expect.objectContaining({
          id: expect.any(String),
          name: "Alice Johnson",
          email: "alice@example.com",
          role: UserRole.CUSTOMER,
        })
      );
      expect(res.body.user.passwordHash).toBeUndefined();
      expect(res.body.user.password).toBeUndefined();

      const dbUser = await prisma.user.findUnique({
        where: { email: "alice@example.com" },
      });
      expect(dbUser).not.toBeNull();
      expect(dbUser?.passwordHash).not.toBe("Password123!");
      expect(dbUser?.passwordHash.startsWith("$2")).toBe(true);
    });

    it("ignores any role field supplied during public registration and creates CUSTOMER", async () => {
      const res = await request(app).post("/api/auth/register").send({
        name: "Mallory",
        email: "mallory@example.com",
        password: "Password123!",
        role: "ADMIN",
      });

      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe(UserRole.CUSTOMER);
    });

    it("rejects duplicate email registration with 409", async () => {
      await request(app).post("/api/auth/register").send({
        name: "Alice",
        email: "alice@example.com",
        password: "Password123!",
      });

      const dupRes = await request(app).post("/api/auth/register").send({
        name: "Alice Two",
        email: "ALICE@example.com",
        password: "Password123!",
      });

      expect(dupRes.status).toBe(409);
      expect(dupRes.body.error.code).toBe("EMAIL_ALREADY_EXISTS");
    });

    it("rejects invalid registration input with 400", async () => {
      const res = await request(app).post("/api/auth/register").send({
        name: "A",
        email: "not-an-email",
        password: "short",
      });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });
  });

  describe("POST /api/auth/register-admin", () => {
    it("rejects admin registration when setup key is missing or invalid", async () => {
      const missingRes = await request(app).post("/api/auth/register-admin").send({
        name: "Admin User",
        email: "admin@example.com",
        password: "AdminPassword123!",
      });
      expect(missingRes.status).toBe(403);

      const wrongRes = await request(app)
        .post("/api/auth/register-admin")
        .set("x-admin-setup-key", "wrong-key")
        .send({
          name: "Admin User",
          email: "admin@example.com",
          password: "AdminPassword123!",
        });
      expect(wrongRes.status).toBe(403);
    });

    it("creates an ADMIN account when valid setup key header is provided", async () => {
      const res = await request(app)
        .post("/api/auth/register-admin")
        .set("x-admin-setup-key", env.ADMIN_SETUP_KEY)
        .send({
          name: "Admin User",
          email: "admin@example.com",
          password: "AdminPassword123!",
        });

      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe(UserRole.ADMIN);
      expect(res.body.user.passwordHash).toBeUndefined();
      expect(res.body.token).toEqual(expect.any(String));
    });
  });

  describe("POST /api/auth/login", () => {
    beforeEach(async () => {
      await request(app).post("/api/auth/register").send({
        name: "Bob",
        email: "bob@example.com",
        password: "BobPassword123!",
      });
    });

    it("logs in an existing user with valid credentials and returns JWT", async () => {
      const res = await request(app).post("/api/auth/login").send({
        email: "bob@example.com",
        password: "BobPassword123!",
      });

      expect(res.status).toBe(200);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toEqual(
        expect.objectContaining({
          email: "bob@example.com",
          name: "Bob",
          role: UserRole.CUSTOMER,
        })
      );
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    it("rejects invalid password with 401", async () => {
      const res = await request(app).post("/api/auth/login").send({
        email: "bob@example.com",
        password: "WrongPassword!",
      });

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe("INVALID_CREDENTIALS");
    });

    it("rejects non-existent email with 401", async () => {
      const res = await request(app).post("/api/auth/login").send({
        email: "nobody@example.com",
        password: "BobPassword123!",
      });

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe("INVALID_CREDENTIALS");
    });
  });

  describe("Protected routes & Role-based authorization", () => {
    it("allows authenticated user to fetch GET /api/auth/me and rejects unauthenticated requests", async () => {
      const unauthRes = await request(app).get("/api/auth/me");
      expect(unauthRes.status).toBe(401);

      const regRes = await request(app).post("/api/auth/register").send({
        name: "Carol",
        email: "carol@example.com",
        password: "CarolPassword123!",
      });

      const meRes = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${regRes.body.token}`);

      expect(meRes.status).toBe(200);
      expect(meRes.body.user).toEqual(
        expect.objectContaining({
          email: "carol@example.com",
          name: "Carol",
          role: UserRole.CUSTOMER,
        })
      );
      expect(meRes.body.user.passwordHash).toBeUndefined();
    });

    it("restricts GET /api/auth/admin-check to ADMIN role only", async () => {
      const customerRes = await request(app).post("/api/auth/register").send({
        name: "Customer",
        email: "cust@example.com",
        password: "CustPassword123!",
      });
      const adminRes = await request(app)
        .post("/api/auth/register-admin")
        .set("x-admin-setup-key", env.ADMIN_SETUP_KEY)
        .send({
          name: "Admin",
          email: "admin2@example.com",
          password: "AdminPassword123!",
        });

      const forbiddenRes = await request(app)
        .get("/api/auth/admin-check")
        .set("Authorization", `Bearer ${customerRes.body.token}`);
      expect(forbiddenRes.status).toBe(403);

      const okRes = await request(app)
        .get("/api/auth/admin-check")
        .set("Authorization", `Bearer ${adminRes.body.token}`);
      expect(okRes.status).toBe(200);
    });
  });
});
