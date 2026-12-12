import { Booking, BookingStatus, Event, Prisma } from "@prisma/client";
import { prisma } from "../config/prisma";
import { AppError } from "../utils/AppError";
import { calculateBookingTotalPrice } from "../validators/booking.validator";

interface LockedEventRow {
  id: string;
  dateTime: Date;
  ticketPrice: Prisma.Decimal;
  seatsAvailable: number;
}

interface LockedBookingRow {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  status: BookingStatus;
  eventDateTime: Date;
}

export type BookingWithEvent = Booking & { event: Event };

export class BookingRepository {
  async findByUserId(userId: string): Promise<BookingWithEvent[]> {
    return prisma.booking.findMany({
      where: { userId },
      include: { event: true },
      orderBy: { bookedAt: "desc" },
    });
  }

  async createBookingTransactional(
    userId: string,
    eventId: string,
    tickets: number
  ): Promise<BookingWithEvent> {
    return prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<LockedEventRow[]>`
        SELECT id, "dateTime", "ticketPrice", "seatsAvailable"
        FROM "Event"
        WHERE id = ${eventId}::uuid
        FOR UPDATE
      `;

      const event = rows[0];
      if (!event) {
        throw new AppError("Event not found", 404, "EVENT_NOT_FOUND");
      }

      if (new Date(event.dateTime) <= new Date()) {
        throw new AppError(
          "Cannot book tickets for a past or started event",
          400,
          "EVENT_ALREADY_STARTED"
        );
      }

      if (event.seatsAvailable < tickets) {
        throw new AppError(
          event.seatsAvailable === 0
            ? "This event is sold out"
            : `Only ${event.seatsAvailable} seat(s) remaining`,
          409,
          "INSUFFICIENT_SEATS"
        );
      }

      await tx.event.update({
        where: { id: eventId },
        data: {
          seatsAvailable: { decrement: tickets },
        },
      });

      const totalPrice = calculateBookingTotalPrice(
        new Prisma.Decimal(event.ticketPrice),
        tickets
      );

      return tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          totalPrice,
          status: BookingStatus.CONFIRMED,
        },
        include: { event: true },
      });
    });
  }

  async cancelBookingTransactional(
    bookingId: string,
    userId: string
  ): Promise<BookingWithEvent> {
    return prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<LockedBookingRow[]>`
        SELECT b.id, b."userId", b."eventId", b.tickets, b.status, e."dateTime" AS "eventDateTime"
        FROM "Booking" b
        INNER JOIN "Event" e ON e.id = b."eventId"
        WHERE b.id = ${bookingId}::uuid
        FOR UPDATE OF b
      `;

      const booking = rows[0];
      if (!booking) {
        throw new AppError("Booking not found", 404, "BOOKING_NOT_FOUND");
      }

      if (booking.userId !== userId) {
        throw new AppError(
          "You do not have permission to cancel this booking",
          403,
          "FORBIDDEN"
        );
      }

      if (booking.status === BookingStatus.CANCELLED) {
        throw new AppError(
          "Booking has already been cancelled",
          409,
          "BOOKING_ALREADY_CANCELLED"
        );
      }

      if (new Date(booking.eventDateTime) <= new Date()) {
        throw new AppError(
          "Cannot cancel a booking after the event has started",
          400,
          "EVENT_ALREADY_STARTED"
        );
      }

      await tx.event.update({
        where: { id: booking.eventId },
        data: {
          seatsAvailable: { increment: booking.tickets },
        },
      });

      return tx.booking.update({
        where: { id: bookingId },
        data: {
          status: BookingStatus.CANCELLED,
          cancelledAt: new Date(),
        },
        include: { event: true },
      });
    });
  }
}

export const bookingRepository = new BookingRepository();
