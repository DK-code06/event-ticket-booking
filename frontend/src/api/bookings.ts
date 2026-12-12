import type { BookingItem } from "../types/api";
import { apiClient } from "./client";

export const bookingsApi = {
  async getMyBookings(): Promise<BookingItem[]> {
    const { data } = await apiClient.get<{ bookings: BookingItem[] }>("/bookings/me");
    return data.bookings;
  },

  async cancel(bookingId: string): Promise<BookingItem> {
    const { data } = await apiClient.post<{ booking: BookingItem }>(
      `/bookings/${bookingId}/cancel`
    );
    return data.booking;
  },
};
