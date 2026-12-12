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

export type BookingWithEvent = Booking & { event: Event };

export class BookingRepository {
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
}

export const bookingRepository = new BookingRepository();
