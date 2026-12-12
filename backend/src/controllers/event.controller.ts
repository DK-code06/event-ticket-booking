import { Request, Response } from "express";
import { eventService } from "../services/event.service";
import {
  validateAddSeatsInput,
  validateCreateEventInput,
  validateEventSearchQuery,
  validateUpdateEventInput,
  validateUuidParam,
} from "../validators/event.validator";

export const createEvent = async (req: Request, res: Response): Promise<void> => {
  const input = validateCreateEventInput(req.body);
  const event = await eventService.createEvent(input);
  res.status(201).json({ event });
};

export const listEvents = async (req: Request, res: Response): Promise<void> => {
  const includePast = req.query.includePast === "true";
  const events = await eventService.listEvents(includePast);
  res.status(200).json({ events });
};

export const searchEvents = async (req: Request, res: Response): Promise<void> => {
  const query = validateEventSearchQuery(req.query);
  const events = await eventService.searchEvents(query);
  res.status(200).json({ events });
};

export const getEventById = async (req: Request, res: Response): Promise<void> => {
  const id = validateUuidParam(req.params.id);
  const event = await eventService.getEventById(id);
  res.status(200).json({ event });
};

export const updateEvent = async (req: Request, res: Response): Promise<void> => {
  const id = validateUuidParam(req.params.id);
  const input = validateUpdateEventInput(req.body);
  const event = await eventService.updateEvent(id, input);
  res.status(200).json({ event });
};

export const deleteEvent = async (req: Request, res: Response): Promise<void> => {
  const id = validateUuidParam(req.params.id);
  await eventService.deleteEvent(id);
  res.status(200).json({ message: "Event deleted successfully" });
};

export const addSeats = async (req: Request, res: Response): Promise<void> => {
  const id = validateUuidParam(req.params.id);
  const { seats } = validateAddSeatsInput(req.body);
  const event = await eventService.addSeats(id, seats);
  res.status(200).json({ event });
};
