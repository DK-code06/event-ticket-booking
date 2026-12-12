import { Event } from "@prisma/client";
import { eventRepository } from "../repositories/event.repository";
import { AppError } from "../utils/AppError";
import {
  CreateEventInput,
  EventSearchQuery,
  UpdateEventInput,
} from "../validators/event.validator";

export interface EventDto {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
  createdAt: Date;
  updatedAt: Date;
}

export const toEventDto = (event: Event): EventDto => ({
  id: event.id,
  eventCode: event.eventCode,
  name: event.name,
  venue: event.venue,
  category: event.category,
  dateTime: event.dateTime,
  ticketPrice: Number(event.ticketPrice),
  seatsAvailable: event.seatsAvailable,
  createdAt: event.createdAt,
  updatedAt: event.updatedAt,
});

export class EventService {
  async createEvent(input: CreateEventInput): Promise<EventDto> {
    const existing = await eventRepository.findByEventCodeInsensitive(input.eventCode);
    if (existing) {
      throw new AppError(
        "An event with this event code already exists",
        409,
        "DUPLICATE_EVENT_CODE"
      );
    }

    const created = await eventRepository.create(input);
    return toEventDto(created);
  }

  async listEvents(includePast = false): Promise<EventDto[]> {
    const events = await eventRepository.list(includePast);
    return events.map(toEventDto);
  }

  async searchEvents(query: EventSearchQuery): Promise<EventDto[]> {
    const events = await eventRepository.search(query);
    return events.map(toEventDto);
  }

  async getEventById(id: string): Promise<EventDto> {
    const event = await eventRepository.findById(id);
    if (!event) {
      throw new AppError("Event not found", 404, "EVENT_NOT_FOUND");
    }
    return toEventDto(event);
  }

  async updateEvent(id: string, input: UpdateEventInput): Promise<EventDto> {
    const existing = await eventRepository.findById(id);
    if (!existing) {
      throw new AppError("Event not found", 404, "EVENT_NOT_FOUND");
    }

    if (input.eventCode !== undefined) {
      const conflict = await eventRepository.findByEventCodeInsensitive(
        input.eventCode,
        id
      );
      if (conflict) {
        throw new AppError(
          "An event with this event code already exists",
          409,
          "DUPLICATE_EVENT_CODE"
        );
      }
    }

    const updated = await eventRepository.update(id, input);
    return toEventDto(updated);
  }

  async deleteEvent(id: string): Promise<void> {
    const existing = await eventRepository.findById(id);
    if (!existing) {
      throw new AppError("Event not found", 404, "EVENT_NOT_FOUND");
    }

    await eventRepository.delete(id);
  }

  async addSeats(id: string, seats: number): Promise<EventDto> {
    const existing = await eventRepository.findById(id);
    if (!existing) {
      throw new AppError("Event not found", 404, "EVENT_NOT_FOUND");
    }

    const updated = await eventRepository.addSeats(id, seats);
    return toEventDto(updated);
  }
}

export const eventService = new EventService();
