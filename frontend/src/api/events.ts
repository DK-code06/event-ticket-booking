import type {
  BookingItem,
  CreateEventPayload,
  EventItem,
  EventSearchParams,
  UpdateEventPayload,
} from "../types/api";
import { apiClient } from "./client";

export const eventsApi = {
  async listUpcoming(includePast = false): Promise<EventItem[]> {
    const { data } = await apiClient.get<{ events: EventItem[] }>("/events", {
      params: includePast ? { includePast: "true" } : undefined,
    });
    return data.events;
  },

  async search(params: EventSearchParams): Promise<EventItem[]> {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, value]) => value !== undefined && value !== "")
    );
    const { data } = await apiClient.get<{ events: EventItem[] }>("/events/search", {
      params: cleanParams,
    });
    return data.events;
  },

  async getById(id: string): Promise<EventItem> {
    const { data } = await apiClient.get<{ event: EventItem }>(`/events/${id}`);
    return data.event;
  },

  async create(payload: CreateEventPayload): Promise<EventItem> {
    const { data } = await apiClient.post<{ event: EventItem }>("/events", payload);
    return data.event;
  },

  async update(id: string, payload: UpdateEventPayload): Promise<EventItem> {
    const { data } = await apiClient.put<{ event: EventItem }>(`/events/${id}`, payload);
    return data.event;
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete(`/events/${id}`);
  },

  async addSeats(id: string, seats: number): Promise<EventItem> {
    const { data } = await apiClient.post<{ event: EventItem }>(`/events/${id}/add-seats`, {
      seats,
    });
    return data.event;
  },

  async book(id: string, tickets: number): Promise<BookingItem> {
    const { data } = await apiClient.post<{ booking: BookingItem }>(`/events/${id}/book`, {
      tickets,
    });
    return data.booking;
  },
};
