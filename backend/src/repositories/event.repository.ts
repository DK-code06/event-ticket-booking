import { Event, Prisma } from "@prisma/client";
import { prisma } from "../config/prisma";
import { CreateEventInput, EventSearchQuery, UpdateEventInput } from "../validators/event.validator";

export class EventRepository {
  async findById(id: string): Promise<Event | null> {
    return prisma.event.findUnique({ where: { id } });
  }

  async findByEventCodeInsensitive(
    eventCode: string,
    excludeId?: string
  ): Promise<Event | null> {
    return prisma.event.findFirst({
      where: {
        eventCode: { equals: eventCode, mode: "insensitive" },
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
    });
  }

  async create(data: CreateEventInput): Promise<Event> {
    return prisma.event.create({
      data: {
        eventCode: data.eventCode,
        name: data.name,
        venue: data.venue,
        category: data.category,
        dateTime: data.dateTime,
        ticketPrice: new Prisma.Decimal(data.ticketPrice.toFixed(2)),
        seatsAvailable: data.seatsAvailable,
      },
    });
  }

  async update(id: string, data: UpdateEventInput): Promise<Event> {
    return prisma.event.update({
      where: { id },
      data: {
        ...(data.eventCode !== undefined ? { eventCode: data.eventCode } : {}),
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.venue !== undefined ? { venue: data.venue } : {}),
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...(data.dateTime !== undefined ? { dateTime: data.dateTime } : {}),
        ...(data.ticketPrice !== undefined
          ? { ticketPrice: new Prisma.Decimal(data.ticketPrice.toFixed(2)) }
          : {}),
        ...(data.seatsAvailable !== undefined
          ? { seatsAvailable: data.seatsAvailable }
          : {}),
      },
    });
  }

  async delete(id: string): Promise<Event> {
    return prisma.event.delete({ where: { id } });
  }

  async addSeats(id: string, seats: number): Promise<Event> {
    return prisma.event.update({
      where: { id },
      data: {
        seatsAvailable: { increment: seats },
      },
    });
  }

  async list(includePast = false): Promise<Event[]> {
    return prisma.event.findMany({
      where: includePast ? undefined : { dateTime: { gte: new Date() } },
      orderBy: { dateTime: "asc" },
    });
  }

  async search(query: EventSearchQuery): Promise<Event[]> {
    const where: Prisma.EventWhereInput = {};

    if (query.q) {
      where.OR = [
        { name: { contains: query.q, mode: "insensitive" } },
        { venue: { contains: query.q, mode: "insensitive" } },
        { eventCode: { contains: query.q, mode: "insensitive" } },
      ];
    }

    if (query.name) {
      where.name = { contains: query.name, mode: "insensitive" };
    }

    if (query.venue) {
      where.venue = { contains: query.venue, mode: "insensitive" };
    }

    if (query.category) {
      where.category = { equals: query.category, mode: "insensitive" };
    }

    const dateFilter: Prisma.DateTimeFilter = {};
    if (query.startDate) {
      dateFilter.gte = query.startDate;
    } else if (!query.includePast && !query.endDate) {
      dateFilter.gte = new Date();
    }
    if (query.endDate) {
      dateFilter.lte = query.endDate;
    }
    if (Object.keys(dateFilter).length > 0) {
      where.dateTime = dateFilter;
    }

    const priceFilter: Prisma.DecimalFilter = {};
    if (query.minPrice !== undefined) {
      priceFilter.gte = new Prisma.Decimal(query.minPrice.toFixed(2));
    }
    if (query.maxPrice !== undefined) {
      priceFilter.lte = new Prisma.Decimal(query.maxPrice.toFixed(2));
    }
    if (Object.keys(priceFilter).length > 0) {
      where.ticketPrice = priceFilter;
    }

    return prisma.event.findMany({
      where,
      orderBy: { dateTime: "asc" },
    });
  }
}

export const eventRepository = new EventRepository();
