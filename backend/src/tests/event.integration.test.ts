import request from "supertest";
import { app } from "../app";
import { env } from "../config/env";
import { prisma } from "../config/prisma";

describe("Event Management & Search Integration Tests", () => {
  let adminToken: string;
  let customerToken: string;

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
        name: "Admin User",
        email: "admin@events.test",
        password: "AdminPassword123!",
      });
    adminToken = adminRes.body.token;

    const customerRes = await request(app).post("/api/auth/register").send({
      name: "Customer User",
      email: "customer@events.test",
      password: "CustomerPassword123!",
    });
    customerToken = customerRes.body.token;
  });

  afterAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  describe("POST /api/events", () => {
    it("allows admin to create an event", async () => {
      const res = await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          eventCode: "CONF-2026",
          name: "Tech Summit 2026",
          venue: "Convention Center",
          category: "Conference",
          dateTime: futureDate(10),
          ticketPrice: 149.99,
          seatsAvailable: 200,
        });

      expect(res.status).toBe(201);
      expect(res.body.event).toEqual(
        expect.objectContaining({
          id: expect.any(String),
          eventCode: "CONF-2026",
          name: "Tech Summit 2026",
          venue: "Convention Center",
          category: "Conference",
          ticketPrice: 149.99,
          seatsAvailable: 200,
        })
      );
    });

    it("rejects duplicate event codes during creation with 409", async () => {
      const payload = {
        eventCode: "DUP-101",
        name: "First Event",
        venue: "Hall A",
        category: "Music",
        dateTime: futureDate(5),
        ticketPrice: 50,
        seatsAvailable: 100,
      };

      await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${adminToken}`)
        .send(payload);

      const dupRes = await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ ...payload, eventCode: "dup-101", name: "Second Event" });

      expect(dupRes.status).toBe(409);
      expect(dupRes.body.error.code).toBe("DUPLICATE_EVENT_CODE");
    });

    it("rejects event creation with missing fields or invalid data", async () => {
      const missingRes = await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ eventCode: "BAD-1" });
      expect(missingRes.status).toBe(400);

      const negativePriceRes = await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          eventCode: "BAD-2",
          name: "Invalid Price",
          venue: "Hall",
          category: "Music",
          dateTime: futureDate(5),
          ticketPrice: -5,
          seatsAvailable: 10,
        });
      expect(negativePriceRes.status).toBe(400);
    });

    it("rejects unauthorized event creation by customer or unauthenticated user", async () => {
      const payload = {
        eventCode: "UNAUTH-1",
        name: "Unauthorized Event",
        venue: "Hall A",
        category: "Music",
        dateTime: futureDate(5),
        ticketPrice: 30,
        seatsAvailable: 50,
      };

      const noAuthRes = await request(app).post("/api/events").send(payload);
      expect(noAuthRes.status).toBe(401);

      const custRes = await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${customerToken}`)
        .send(payload);
      expect(custRes.status).toBe(403);
    });
  });

  describe("GET /api/events & GET /api/events/search", () => {
    beforeEach(async () => {
      await prisma.event.createMany({
        data: [
          {
            eventCode: "MUS-01",
            name: "Jazz Night Live",
            venue: "Blue Note Arena",
            category: "Music",
            dateTime: new Date(futureDate(5)),
            ticketPrice: 75.0,
            seatsAvailable: 80,
          },
          {
            eventCode: "TECH-02",
            name: "AI Developers Conference",
            venue: "Silicon Hall",
            category: "Tech",
            dateTime: new Date(futureDate(15)),
            ticketPrice: 250.0,
            seatsAvailable: 150,
          },
          {
            eventCode: "SPO-03",
            name: "Championship Finals",
            venue: "National Stadium",
            category: "Sports",
            dateTime: new Date(futureDate(30)),
            ticketPrice: 120.0,
            seatsAvailable: 500,
          },
          {
            eventCode: "PAST-04",
            name: "Past Rock Show",
            venue: "Old Theater",
            category: "Music",
            dateTime: new Date(pastDate(3)),
            ticketPrice: 40.0,
            seatsAvailable: 20,
          },
        ],
      });
    });

    it("lists only upcoming events on GET /api/events", async () => {
      const res = await request(app).get("/api/events");

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(3);
      const codes = res.body.events.map((e: { eventCode: string }) => e.eventCode);
      expect(codes).toEqual(["MUS-01", "TECH-02", "SPO-03"]);
    });

    it("searches events by name, venue, and category", async () => {
      const byName = await request(app).get("/api/events/search").query({ name: "jazz" });
      expect(byName.status).toBe(200);
      expect(byName.body.events).toHaveLength(1);
      expect(byName.body.events[0].eventCode).toBe("MUS-01");

      const byVenue = await request(app).get("/api/events/search").query({ venue: "silicon" });
      expect(byVenue.status).toBe(200);
      expect(byVenue.body.events).toHaveLength(1);
      expect(byVenue.body.events[0].eventCode).toBe("TECH-02");

      const byCategory = await request(app).get("/api/events/search").query({ category: "Sports" });
      expect(byCategory.status).toBe(200);
      expect(byCategory.body.events).toHaveLength(1);
      expect(byCategory.body.events[0].eventCode).toBe("SPO-03");
    });

    it("filters events by date range and price range", async () => {
      const byDate = await request(app)
        .get("/api/events/search")
        .query({
          startDate: futureDate(10),
          endDate: futureDate(20),
        });
      expect(byDate.status).toBe(200);
      expect(byDate.body.events).toHaveLength(1);
      expect(byDate.body.events[0].eventCode).toBe("TECH-02");

      const byPrice = await request(app)
        .get("/api/events/search")
        .query({ minPrice: "80", maxPrice: "150" });
      expect(byPrice.status).toBe(200);
      expect(byPrice.body.events).toHaveLength(1);
      expect(byPrice.body.events[0].eventCode).toBe("SPO-03");
    });

    it("returns empty array when no events match search criteria", async () => {
      const res = await request(app)
        .get("/api/events/search")
        .query({ name: "NonExistentShowXYZ" });
      expect(res.status).toBe(200);
      expect(res.body.events).toEqual([]);
    });
  });

  describe("PUT /api/events/:id, DELETE /api/events/:id & POST /api/events/:id/add-seats", () => {
    let eventId: string;
    let otherEventId: string;

    beforeEach(async () => {
      const res1 = await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          eventCode: "UPD-01",
          name: "Original Event",
          venue: "Venue 1",
          category: "Music",
          dateTime: futureDate(7),
          ticketPrice: 60,
          seatsAvailable: 50,
        });
      eventId = res1.body.event.id;

      const res2 = await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          eventCode: "UPD-02",
          name: "Other Event",
          venue: "Venue 2",
          category: "Tech",
          dateTime: futureDate(8),
          ticketPrice: 90,
          seatsAvailable: 40,
        });
      otherEventId = res2.body.event.id;
    });

    it("allows admin to update an event and rejects duplicate eventCode on another event", async () => {
      const updateRes = await request(app)
        .put(`/api/events/${eventId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          eventCode: "UPD-01",
          name: "Updated Event Name",
          ticketPrice: 75,
        });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.event.name).toBe("Updated Event Name");
      expect(updateRes.body.event.ticketPrice).toBe(75);

      const dupUpdateRes = await request(app)
        .put(`/api/events/${otherEventId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ eventCode: "UPD-01" });

      expect(dupUpdateRes.status).toBe(409);
      expect(dupUpdateRes.body.error.code).toBe("DUPLICATE_EVENT_CODE");
    });

    it("rejects unauthorized updates and deletions", async () => {
      const custUpdate = await request(app)
        .put(`/api/events/${eventId}`)
        .set("Authorization", `Bearer ${customerToken}`)
        .send({ name: "Hacked" });
      expect(custUpdate.status).toBe(403);

      const custDelete = await request(app)
        .delete(`/api/events/${eventId}`)
        .set("Authorization", `Bearer ${customerToken}`);
      expect(custDelete.status).toBe(403);
    });

    it("allows admin to delete an event", async () => {
      const delRes = await request(app)
        .delete(`/api/events/${eventId}`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(delRes.status).toBe(200);

      const getRes = await request(app).get(`/api/events/${eventId}`);
      expect(getRes.status).toBe(404);
    });

    it("allows admin to add seats and rejects invalid seat counts or non-admin", async () => {
      const addRes = await request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ seats: 30 });

      expect(addRes.status).toBe(200);
      expect(addRes.body.event.seatsAvailable).toBe(80);

      const badRes = await request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ seats: 0 });
      expect(badRes.status).toBe(400);

      const custRes = await request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set("Authorization", `Bearer ${customerToken}`)
        .send({ seats: 10 });
      expect(custRes.status).toBe(403);
    });
  });
});
