import { rateLimit } from "express-rate-limit";
import { Router } from "express";
import {
  adminCheck,
  forgotPasswordHandler,
  login,
  me,
  register,
  resendOtpHandler,
  resetPasswordHandler,
  verify,
  verifyEmailOtpHandler,
} from "../controllers/auth.controller.js";
import { authenticate } from "../middlewares/authenticate.js";
import { authorizeRoles } from "../middlewares/authorize-roles.js";
import { AppRoleCode } from "../generated/prisma/enums.js";

export const authRouter = Router();

const registrationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: { message: "Too many registration attempts. Try again later." } },
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: { message: "Too many login attempts. Try again later." } },
});

authRouter.post("/register", registrationLimiter, register);
authRouter.post("/verify-email-otp", loginLimiter, verifyEmailOtpHandler);
authRouter.post("/resend-verification-otp", registrationLimiter, resendOtpHandler);
authRouter.post("/forgot-password", registrationLimiter, forgotPasswordHandler);
authRouter.post("/reset-password", loginLimiter, resetPasswordHandler);
authRouter.post("/login", loginLimiter, login);
authRouter.get("/me", authenticate, me);
authRouter.get("/verify", authenticate, verify);
authRouter.get("/admin-check", authenticate, authorizeRoles(AppRoleCode.PLATFORM_ADMIN), adminCheck);
