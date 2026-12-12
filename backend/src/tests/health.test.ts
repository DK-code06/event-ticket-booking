import request from "supertest";
import { app } from "../app";
import { prisma } from "../config/prisma";

describe("Backend Foundation & Health Check", () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("GET /api/health returns 200 and confirms database connectivity", async () => {
    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual(
      expect.objectContaining({
        status: "ok",
        database: "connected",
      })
    );
  });

  it("returns 404 for unknown API routes", async () => {
    const response = await request(app).get("/api/does-not-exist");

    expect(response.status).toBe(404);
    expect(response.body).toEqual(
      expect.objectContaining({
        error: expect.objectContaining({
          code: "NOT_FOUND",
          message: expect.any(String),
        }),
      })
    );
  });

  it("enforces non-negative seatsAvailable constraint at PostgreSQL level", async () => {
    await expect(
      prisma.event.create({
        data: {
          eventCode: `TEST-NEG-${Date.now()}`,
          name: "Negative Seats Test",
          venue: "Test Hall",
          category: "Test",
          dateTime: new Date(Date.now() + 86400000),
          ticketPrice: "10.00",
          seatsAvailable: -1,
        },
      })
    ).rejects.toThrow();
  });
});
