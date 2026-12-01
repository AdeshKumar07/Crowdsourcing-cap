import compression from "compression";
import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { allowedOrigins, env } from "./config/env.js";
import { errorHandler, notFound } from "./middlewares/error-handler.js";
import { requestLogger } from "./middlewares/request-logger.js";
import { adminRouter } from "./routes/admin.routes.js";
import { aiRouter } from "./routes/ai.routes.js";
import { analyticsRouter } from "./routes/analytics.routes.js";
import { authRouter } from "./routes/auth.routes.js";
import { challengeRouter } from "./routes/challenge.routes.js";
import { governmentReviewRouter } from "./routes/government-review.routes.js";
import { healthRouter } from "./routes/health.routes.js";
import { industryRouter } from "./routes/industry.routes.js";
import { mentorRouter } from "./routes/mentor.routes.js";
import { monitoringRouter } from "./routes/monitoring.routes.js";
import { notificationRouter } from "./routes/notification.routes.js";
import { projectRouter } from "./routes/project.routes.js";
import { studentRouter } from "./routes/student.routes.js";
import { teamRouter } from "./routes/team.routes.js";
import { universityRouter } from "./routes/university.routes.js";

export const app = express();

app.disable("x-powered-by");
app.use(helmet());
app.use(compression());
app.use(cors({ origin: (origin, callback) => callback(null, !origin || allowedOrigins.includes(origin)) }));
app.use(express.json({ limit: "1mb" }));
app.use(requestLogger);
app.use(
  "/api",
  rateLimit({ windowMs: 15 * 60 * 1000, limit: 600, standardHeaders: "draft-8", legacyHeaders: false }),
);
app.use("/api", healthRouter);
app.use("/api/admin", adminRouter);
app.use("/api/auth", authRouter);
app.use("/api/challenges", challengeRouter);
app.use("/api/government", governmentReviewRouter);
app.use("/api/ai", aiRouter);
app.use("/api/universities", universityRouter);
app.use("/api/students", studentRouter);
app.use("/api/mentors", mentorRouter);
app.use("/api/teams", teamRouter);
app.use("/api/industry", industryRouter);
app.use("/api/projects", projectRouter);
app.use("/api/notifications", notificationRouter);
app.use("/api/analytics", analyticsRouter);
app.use("/api/monitoring", monitoringRouter);
app.use(notFound);
app.use(errorHandler);

if (env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}
