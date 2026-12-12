import { Router } from "express";
import { authRouter } from "./auth.routes";
import { eventRouter } from "./event.routes";
import { healthRouter } from "./health.routes";

const router = Router();

router.use("/health", healthRouter);
router.use("/auth", authRouter);
router.use("/events", eventRouter);

export { router as apiRouter };
