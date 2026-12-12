import { Request, Response } from "express";
import { bookingService } from "../services/booking.service";
import { AppError } from "../utils/AppError";
import { validateUuidParam } from "../utils/validation";
import { validateBookTicketsInput } from "../validators/booking.validator";

export const bookEventTickets = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw new AppError("Authentication required", 401, "UNAUTHORIZED");
  }

  const eventId = validateUuidParam(req.params.id);
  const { tickets } = validateBookTicketsInput(req.body);
  const booking = await bookingService.bookTickets(req.user.id, eventId, tickets);

  res.status(201).json({ booking });
};

export const getMyBookings = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw new AppError("Authentication required", 401, "UNAUTHORIZED");
  }

  const bookings = await bookingService.getUserBookings(req.user.id);
  res.status(200).json({ bookings });
};

export const cancelBooking = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw new AppError("Authentication required", 401, "UNAUTHORIZED");
  }

  const bookingId = validateUuidParam(req.params.id);
  const booking = await bookingService.cancelBooking(bookingId, req.user.id);
  res.status(200).json({ booking });
};
