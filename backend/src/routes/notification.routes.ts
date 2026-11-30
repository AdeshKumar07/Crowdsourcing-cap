import { Router } from "express";
import { authenticate } from "../middlewares/authenticate.js";
import {
  deleteNotification,
  getNotificationById,
  getUnreadNotificationCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../services/notification.service.js";
import { listNotificationsSchema, notificationIdSchema } from "../validators/notification.validator.js";

export const notificationRouter = Router();

notificationRouter.use(authenticate);

notificationRouter.get("/", async (request, response, next) => {
  try {
    const query = listNotificationsSchema.parse(request.query);
    const result = await listNotifications(request.auth!.userId, query);
    response.status(200).json(result);
  } catch (error) { next(error); }
});

notificationRouter.get("/unread-count", async (request, response, next) => {
  try {
    const unreadCount = await getUnreadNotificationCount(request.auth!.userId);
    response.status(200).json({ data: { unreadCount } });
  } catch (error) { next(error); }
});

notificationRouter.patch("/read-all", async (request, response, next) => {
  try {
    const data = await markAllNotificationsRead(request.auth!.userId);
    response.status(200).json({ data });
  } catch (error) { next(error); }
});

notificationRouter.get("/:id", async (request, response, next) => {
  try {
    const { id } = notificationIdSchema.parse(request.params);
    const data = await getNotificationById(id, request.auth!.userId);
    response.status(200).json({ data });
  } catch (error) { next(error); }
});

notificationRouter.patch("/:id/read", async (request, response, next) => {
  try {
    const { id } = notificationIdSchema.parse(request.params);
    const data = await markNotificationRead(id, request.auth!.userId);
    response.status(200).json({ data });
  } catch (error) { next(error); }
});

notificationRouter.delete("/:id", async (request, response, next) => {
  try {
    const { id } = notificationIdSchema.parse(request.params);
    await deleteNotification(id, request.auth!.userId);
    response.status(204).end();
  } catch (error) { next(error); }
});
