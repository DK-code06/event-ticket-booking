import request from "supertest";
import { BookingStatus } from "@prisma/client";
import { app } from "../app";
import { env } from "../config/env";
import { prisma } from "../config/prisma";

describe("End-to-End API Lifecycle Integration Test", () => {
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

  it("supports full admin event lifecycle and customer booking/cancellation flow", async () => {
    // 1. Admin setup & login
    await request(app)
      .post("/api/auth/register-admin")
      .set("x-admin-setup-key", env.ADMIN_SETUP_KEY)
      .send({
        name: "Platform Admin",
        email: "admin@e2e.test",
        password: "AdminPassword123!",
      });

    const adminLogin = await request(app).post("/api/auth/login").send({
      email: "admin@e2e.test",
      password: "AdminPassword123!",
    });
    expect(adminLogin.status).toBe(200);
    const adminToken = adminLogin.body.token;

    // 2. Admin creates an event
    const createRes = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        eventCode: "E2E-2026",
        name: "Full-Stack Summit",
        venue: "Main Hall",
        category: "Tech",
        dateTime: new Date(Date.now() + 7 * 86400000).toISOString(),
        ticketPrice: 50.0,
        seatsAvailable: 10,
      });
    expect(createRes.status).toBe(201);
    const eventId = createRes.body.event.id;

    // 3. Customer registers & searches events
    const custReg = await request(app).post("/api/auth/register").send({
      name: "Alice E2E",
      email: "alice@e2e.test",
      password: "CustPassword123!",
    });
    expect(custReg.status).toBe(201);
    const custToken = custReg.body.token;

    const searchRes = await request(app)
      .get("/api/events/search")
      .query({ name: "Full-Stack", minPrice: "40", maxPrice: "60" });
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.events).toHaveLength(1);

    // 4. Customer books 4 tickets
    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set("Authorization", `Bearer ${custToken}`)
      .send({ tickets: 4 });
    expect(bookRes.status).toBe(201);
    expect(bookRes.body.booking.totalPrice).toBe(200);
    const bookingId = bookRes.body.booking.id;

    // 5. Admin adds 5 seats and increases ticket price to $80
    const addSeatsRes = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ seats: 5 });
    expect(addSeatsRes.status).toBe(200);
    expect(addSeatsRes.body.event.seatsAvailable).toBe(11);

    const priceUpdateRes = await request(app)
      .put(`/api/events/${eventId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ ticketPrice: 80.0 });
    expect(priceUpdateRes.status).toBe(200);

    // 6. Customer checks My Bookings (historical totalPrice must remain 200)
    const myBookingsRes = await request(app)
      .get("/api/bookings/me")
      .set("Authorization", `Bearer ${custToken}`);
    expect(myBookingsRes.status).toBe(200);
    expect(myBookingsRes.body.bookings).toHaveLength(1);
    expect(myBookingsRes.body.bookings[0].totalPrice).toBe(200);

    // 7. Customer cancels booking & seats restore to 15
    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${custToken}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.booking.status).toBe(BookingStatus.CANCELLED);

    const eventAfterCancel = await request(app).get(`/api/events/${eventId}`);
    expect(eventAfterCancel.body.event.seatsAvailable).toBe(15);

    // 8. Swagger OpenAPI endpoint responds
    const docsRes = await request(app).get("/api/docs.json");
    expect(docsRes.status).toBe(200);
    expect(docsRes.body.openapi).toBe("3.0.3");
  });
});
