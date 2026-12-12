import { UserRole } from "@prisma/client";
import { Router } from "express";
import { bookEventTickets } from "../controllers/booking.controller";
import {
  addSeats,
  createEvent,
  deleteEvent,
  getEventById,
  listEvents,
  searchEvents,
  updateEvent,
} from "../controllers/event.controller";
import { authenticate, authorize } from "../middleware/auth.middleware";
import { asyncHandler } from "../utils/asyncHandler";

const router = Router();

router.get("/", asyncHandler(listEvents));
router.get("/search", asyncHandler(searchEvents));
router.get("/:id", asyncHandler(getEventById));

router.post("/", authenticate, authorize(UserRole.ADMIN), asyncHandler(createEvent));
router.put("/:id", authenticate, authorize(UserRole.ADMIN), asyncHandler(updateEvent));
router.delete("/:id", authenticate, authorize(UserRole.ADMIN), asyncHandler(deleteEvent));
router.post(
  "/:id/add-seats",
  authenticate,
  authorize(UserRole.ADMIN),
  asyncHandler(addSeats)
);
router.post("/:id/book", authenticate, asyncHandler(bookEventTickets));

export { router as eventRouter };
