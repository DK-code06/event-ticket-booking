import request from "supertest";
import { BookingStatus } from "@prisma/client";
import { app } from "../app";
import { env } from "../config/env";
import { prisma } from "../config/prisma";

describe("Booking History & Cancellation Integration Tests", () => {
  let adminToken: string;
  let ownerToken: string;
  let otherUserToken: string;
  let eventId: string;

  const futureDate = (daysAhead: number) =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();

  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();

    const adminRes = await request(app)
      .post("/api/auth/register-admin")
      .set("x-admin-setup-key", env.ADMIN_SETUP_KEY)
      .send({
        name: "Admin",
        email: "admin@cancel.test",
        password: "AdminPassword123!",
      });
    adminToken = adminRes.body.token;

    const ownerRes = await request(app).post("/api/auth/register").send({
      name: "Owner",
      email: "owner@cancel.test",
      password: "OwnerPassword123!",
    });
    ownerToken = ownerRes.body.token;

    const otherRes = await request(app).post("/api/auth/register").send({
      name: "Other User",
      email: "other@cancel.test",
      password: "OtherPassword123!",
    });
    otherUserToken = otherRes.body.token;

    const eventRes = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        eventCode: "CANC-101",
        name: "Theater Premiere",
        venue: "Royal Playhouse",
        category: "Theater",
        dateTime: futureDate(5),
        ticketPrice: 80,
        seatsAvailable: 20,
      });
    eventId = eventRes.body.event.id;
  });

  afterAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  describe("GET /api/bookings/me", () => {
    it("requires authentication", async () => {
      const res = await request(app).get("/api/bookings/me");
      expect(res.status).toBe(401);
    });

    it("retrieves only the authenticated user's bookings with event details", async () => {
      await request(app)
        .post(`/api/events/${eventId}/book`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({ tickets: 2 });

      await request(app)
        .post(`/api/events/${eventId}/book`)
        .set("Authorization", `Bearer ${otherUserToken}`)
        .send({ tickets: 3 });

      const res = await request(app)
        .get("/api/bookings/me")
        .set("Authorization", `Bearer ${ownerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.bookings).toHaveLength(1);
      expect(res.body.bookings[0]).toEqual(
        expect.objectContaining({
          tickets: 2,
          totalPrice: 160,
          status: BookingStatus.CONFIRMED,
          event: expect.objectContaining({
            id: eventId,
            eventCode: "CANC-101",
            name: "Theater Premiere",
          }),
        })
      );
    });
  });

  describe("POST /api/bookings/:id/cancel", () => {
    let bookingId: string;

    beforeEach(async () => {
      const bookRes = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({ tickets: 4 });
      bookingId = bookRes.body.booking.id;
    });

    it("cancels an eligible booking, updates status & cancelledAt, and restores seats", async () => {
      const res = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set("Authorization", `Bearer ${ownerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.booking.status).toBe(BookingStatus.CANCELLED);
      expect(res.body.booking.cancelledAt).toEqual(expect.any(String));

      const event = await prisma.event.findUnique({ where: { id: eventId } });
      expect(event?.seatsAvailable).toBe(20);
    });

    it("rejects cancellation by another user with 403 and preserves seats", async () => {
      const res = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set("Authorization", `Bearer ${otherUserToken}`);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe("FORBIDDEN");

      const event = await prisma.event.findUnique({ where: { id: eventId } });
      expect(event?.seatsAvailable).toBe(16);
    });

    it("rejects cancellation after the event has started with 400", async () => {
      await prisma.event.update({
        where: { id: eventId },
        data: { dateTime: new Date(Date.now() - 60_000) },
      });

      const res = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set("Authorization", `Bearer ${ownerToken}`);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("EVENT_ALREADY_STARTED");

      const event = await prisma.event.findUnique({ where: { id: eventId } });
      expect(event?.seatsAvailable).toBe(16);
    });

    it("prevents duplicate cancellation with 409 and restores seats only once", async () => {
      const firstRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set("Authorization", `Bearer ${ownerToken}`);
      expect(firstRes.status).toBe(200);

      const secondRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set("Authorization", `Bearer ${ownerToken}`);
      expect(secondRes.status).toBe(409);
      expect(secondRes.body.error.code).toBe("BOOKING_ALREADY_CANCELLED");

      const event = await prisma.event.findUnique({ where: { id: eventId } });
      expect(event?.seatsAvailable).toBe(20);
    });

    it("handles concurrent cancellation attempts safely so seats are restored exactly once", async () => {
      const concurrentCancels = Array.from({ length: 5 }, () =>
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set("Authorization", `Bearer ${ownerToken}`)
      );

      const responses = await Promise.all(concurrentCancels);
      const successes = responses.filter((r) => r.status === 200);
      const alreadyCancelled = responses.filter((r) => r.status === 409);

      expect(successes).toHaveLength(1);
      expect(alreadyCancelled).toHaveLength(4);

      const event = await prisma.event.findUnique({ where: { id: eventId } });
      expect(event?.seatsAvailable).toBe(20);
    });

    it("returns 400 for invalid booking ID and 404 for unknown booking ID", async () => {
      const badId = await request(app)
        .post("/api/bookings/bad-uuid/cancel")
        .set("Authorization", `Bearer ${ownerToken}`);
      expect(badId.status).toBe(400);

      const missingId = await request(app)
        .post("/api/bookings/00000000-0000-4000-8000-000000000000/cancel")
        .set("Authorization", `Bearer ${ownerToken}`);
      expect(missingId.status).toBe(404);
    });
  });
});
