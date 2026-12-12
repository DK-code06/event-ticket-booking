import { UserRole } from "@prisma/client";
import { Router } from "express";
import {
  adminCheck,
  getMe,
  login,
  register,
  registerAdmin,
} from "../controllers/auth.controller";
import { authenticate, authorize } from "../middleware/auth.middleware";
import { asyncHandler } from "../utils/asyncHandler";

const router = Router();

router.post("/register", asyncHandler(register));
router.post("/register-admin", asyncHandler(registerAdmin));
router.post("/login", asyncHandler(login));
router.get("/me", authenticate, asyncHandler(getMe));
router.get("/admin-check", authenticate, authorize(UserRole.ADMIN), asyncHandler(adminCheck));

export { router as authRouter };
