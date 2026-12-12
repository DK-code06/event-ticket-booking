import request from "supertest";
import { BookingStatus } from "@prisma/client";
import { app } from "../app";
import { env } from "../config/env";
import { prisma } from "../config/prisma";

describe("Transactional Ticket Booking Integration Tests", () => {
  let adminToken: string;
  let customerToken: string;
  let customerId: string;
  let upcomingEventId: string;

  const futureDate = (daysAhead: number) =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();

  const pastDate = (daysAgo: number) =>
    new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();

  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();

    const adminRes = await request(app)
      .post("/api/auth/register-admin")
      .set("x-admin-setup-key", env.ADMIN_SETUP_KEY)
      .send({
        name: "Admin",
        email: "admin@booking.test",
        password: "AdminPassword123!",
      });
    adminToken = adminRes.body.token;

    const customerRes = await request(app).post("/api/auth/register").send({
      name: "Customer",
      email: "customer@booking.test",
      password: "CustomerPassword123!",
    });
    customerToken = customerRes.body.token;
    customerId = customerRes.body.user.id;

    const eventRes = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        eventCode: "BOOK-101",
        name: "Symphony Gala",
        venue: "Grand Opera House",
        category: "Music",
        dateTime: futureDate(10),
        ticketPrice: 49.95,
        seatsAvailable: 10,
      });
    upcomingEventId = eventRes.body.event.id;
  });

  afterAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  it("requires authentication to book tickets", async () => {
    const res = await request(app)
      .post(`/api/events/${upcomingEventId}/book`)
      .send({ tickets: 1 });
    expect(res.status).toBe(401);
  });

  it("books quantity equal to one, creates booking record, calculates totalPrice, and reduces seats", async () => {
    const res = await request(app)
      .post(`/api/events/${upcomingEventId}/book`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ tickets: 1 });

    expect(res.status).toBe(201);
    expect(res.body.booking).toEqual(
      expect.objectContaining({
        id: expect.any(String),
        userId: customerId,
        eventId: upcomingEventId,
        tickets: 1,
        totalPrice: 49.95,
        status: BookingStatus.CONFIRMED,
        bookedAt: expect.any(String),
      })
    );

    const updatedEvent = await prisma.event.findUnique({ where: { id: upcomingEventId } });
    expect(updatedEvent?.seatsAvailable).toBe(9);
  });

  it("books quantity greater than one and preserves historical totalPrice when event price changes later", async () => {
    const res = await request(app)
      .post(`/api/events/${upcomingEventId}/book`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ tickets: 3 });

    expect(res.status).toBe(201);
    expect(res.body.booking.tickets).toBe(3);
    expect(res.body.booking.totalPrice).toBe(149.85);

    await request(app)
      .put(`/api/events/${upcomingEventId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ ticketPrice: 99.0 });

    const savedBooking = await prisma.booking.findUnique({
      where: { id: res.body.booking.id },
    });
    expect(Number(savedBooking?.totalPrice)).toBe(149.85);
  });

  it("rejects zero, negative, and decimal ticket quantities without altering seatsAvailable", async () => {
    for (const badQty of [0, -1, 1.5]) {
      const res = await request(app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set("Authorization", `Bearer ${customerToken}`)
        .send({ tickets: badQty });
      expect(res.status).toBe(400);
    }

    const event = await prisma.event.findUnique({ where: { id: upcomingEventId } });
    expect(event?.seatsAvailable).toBe(10);
  });

  it("rejects booking quantity greater than available seats and leaves seats unchanged", async () => {
    const res = await request(app)
      .post(`/api/events/${upcomingEventId}/book`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ tickets: 11 });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("INSUFFICIENT_SEATS");

    const event = await prisma.event.findUnique({ where: { id: upcomingEventId } });
    expect(event?.seatsAvailable).toBe(10);
  });

  it("rejects booking on a sold-out event", async () => {
    const soldOut = await prisma.event.create({
      data: {
        eventCode: "SOLD-OUT-1",
        name: "Sold Out Show",
        venue: "Small Club",
        category: "Music",
        dateTime: new Date(futureDate(5)),
        ticketPrice: 30,
        seatsAvailable: 0,
      },
    });

    const res = await request(app)
      .post(`/api/events/${soldOut.id}/book`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ tickets: 1 });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("INSUFFICIENT_SEATS");
  });

  it("rejects booking on a past event without altering seatsAvailable", async () => {
    const pastEvent = await prisma.event.create({
      data: {
        eventCode: "PAST-1",
        name: "Yesterday Concert",
        venue: "Old Arena",
        category: "Music",
        dateTime: new Date(pastDate(1)),
        ticketPrice: 25,
        seatsAvailable: 50,
      },
    });

    const res = await request(app)
      .post(`/api/events/${pastEvent.id}/book`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ tickets: 2 });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("EVENT_ALREADY_STARTED");

    const unchanged = await prisma.event.findUnique({ where: { id: pastEvent.id } });
    expect(unchanged?.seatsAvailable).toBe(50);
  });

  it("rejects invalid event ID and non-existent event ID", async () => {
    const invalidRes = await request(app)
      .post("/api/events/not-a-uuid/book")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ tickets: 1 });
    expect(invalidRes.status).toBe(400);

    const notFoundRes = await request(app)
      .post("/api/events/00000000-0000-4000-8000-000000000000/book")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ tickets: 1 });
    expect(notFoundRes.status).toBe(404);
  });

  it("handles concurrent booking requests safely without overselling or negative seats", async () => {
    const scarceEvent = await prisma.event.create({
      data: {
        eventCode: "SCARCE-1",
        name: "Limited VIP Session",
        venue: "VIP Lounge",
        category: "Tech",
        dateTime: new Date(futureDate(3)),
        ticketPrice: 100,
        seatsAvailable: 3,
      },
    });

    const requests = Array.from({ length: 10 }, () =>
      request(app)
        .post(`/api/events/${scarceEvent.id}/book`)
        .set("Authorization", `Bearer ${customerToken}`)
        .send({ tickets: 1 })
    );

    const responses = await Promise.all(requests);
    const successes = responses.filter((r) => r.status === 201);
    const failures = responses.filter((r) => r.status === 409);

    expect(successes).toHaveLength(3);
    expect(failures).toHaveLength(7);

    const finalEvent = await prisma.event.findUnique({ where: { id: scarceEvent.id } });
    expect(finalEvent?.seatsAvailable).toBe(0);

    const bookingCount = await prisma.booking.count({
      where: { eventId: scarceEvent.id, status: BookingStatus.CONFIRMED },
    });
    expect(bookingCount).toBe(3);
  });
});
