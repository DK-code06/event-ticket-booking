import { Router } from "express";
import { cancelBooking, getMyBookings } from "../controllers/booking.controller";
import { authenticate } from "../middleware/auth.middleware";
import { asyncHandler } from "../utils/asyncHandler";

const router = Router();

router.get("/me", authenticate, asyncHandler(getMyBookings));
router.post("/:id/cancel", authenticate, asyncHandler(cancelBooking));

export { router as bookingRouter };
