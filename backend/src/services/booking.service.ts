import { BookingStatus } from "@prisma/client";
import { bookingRepository, BookingWithEvent } from "../repositories/booking.repository";
import { EventDto, toEventDto } from "./event.service";

export interface BookingDto {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  bookedAt: Date;
  cancelledAt: Date | null;
  status: BookingStatus;
  event?: EventDto;
}

export const toBookingDto = (booking: BookingWithEvent): BookingDto => ({
  id: booking.id,
  userId: booking.userId,
  eventId: booking.eventId,
  tickets: booking.tickets,
  totalPrice: Number(booking.totalPrice),
  bookedAt: booking.bookedAt,
  cancelledAt: booking.cancelledAt,
  status: booking.status,
  ...(booking.event ? { event: toEventDto(booking.event) } : {}),
});

export class BookingService {
  async bookTickets(
    userId: string,
    eventId: string,
    tickets: number
  ): Promise<BookingDto> {
    const booking = await bookingRepository.createBookingTransactional(
      userId,
      eventId,
      tickets
    );
    return toBookingDto(booking);
  }

  async getUserBookings(userId: string): Promise<BookingDto[]> {
    const bookings = await bookingRepository.findByUserId(userId);
    return bookings.map(toBookingDto);
  }

  async cancelBooking(bookingId: string, userId: string): Promise<BookingDto> {
    const cancelled = await bookingRepository.cancelBookingTransactional(
      bookingId,
      userId
    );
    return toBookingDto(cancelled);
  }
}

export const bookingService = new BookingService();
