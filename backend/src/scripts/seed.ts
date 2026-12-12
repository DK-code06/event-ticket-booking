import { Prisma, UserRole } from "@prisma/client";
import "../config/env";
import { prisma } from "../config/prisma";
import { hashPassword } from "../utils/password";

async function seed() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL || "admin@eventpass.local";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || "AdminPass123!";
  const customerEmail = process.env.SEED_CUSTOMER_EMAIL || "customer@eventpass.local";
  const customerPassword = process.env.SEED_CUSTOMER_PASSWORD || "CustomerPass123!";

  const adminHash = await hashPassword(adminPassword);
  const customerHash = await hashPassword(customerPassword);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      name: "EventPass Admin",
      email: adminEmail,
      passwordHash: adminHash,
      role: UserRole.ADMIN,
    },
  });

  await prisma.user.upsert({
    where: { email: customerEmail },
    update: {},
    create: {
      name: "Demo Customer",
      email: customerEmail,
      passwordHash: customerHash,
      role: UserRole.CUSTOMER,
    },
  });

  const sampleEvents = [
    {
      eventCode: "MUS-2026-01",
      name: "Symphonic Rock Live",
      venue: "Grand Philharmonic Arena",
      category: "Music",
      dateTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      ticketPrice: new Prisma.Decimal("79.99"),
      seatsAvailable: 120,
    },
    {
      eventCode: "TECH-2026-02",
      name: "Cloud & AI Engineering Summit",
      venue: "Metro Convention Center",
      category: "Tech",
      dateTime: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      ticketPrice: new Prisma.Decimal("149.00"),
      seatsAvailable: 80,
    },
    {
      eventCode: "THE-2026-03",
      name: "Shakespeare Under the Stars",
      venue: "Open Air Amphitheater",
      category: "Theater",
      dateTime: new Date(Date.now() + 21 * 24 * 60 * 60 * 1000),
      ticketPrice: new Prisma.Decimal("45.50"),
      seatsAvailable: 60,
    },
    {
      eventCode: "SPO-2026-04",
      name: "City Derby Finals",
      venue: "National Stadium",
      category: "Sports",
      dateTime: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      ticketPrice: new Prisma.Decimal("95.00"),
      seatsAvailable: 0,
    },
  ];

  for (const evt of sampleEvents) {
    await prisma.event.upsert({
      where: { eventCode: evt.eventCode },
      update: {},
      create: evt,
    });
  }

  console.log("Seed completed successfully.");
}

seed()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
