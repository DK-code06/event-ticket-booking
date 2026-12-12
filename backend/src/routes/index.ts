import { Router } from "express";
import { authRouter } from "./auth.routes";
import { bookingRouter } from "./booking.routes";
import { eventRouter } from "./event.routes";
import { healthRouter } from "./health.routes";

const router = Router();

router.use("/health", healthRouter);
router.use("/auth", authRouter);
router.use("/events", eventRouter);
router.use("/bookings", bookingRouter);

export { router as apiRouter };
