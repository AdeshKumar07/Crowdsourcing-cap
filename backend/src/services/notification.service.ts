import { Prisma } from "../generated/prisma/client.js";
import { NotificationType } from "../generated/prisma/enums.js";
import { getPrisma } from "../config/database.js";

export class NotificationNotFoundError extends Error {
  constructor(message = "Notification not found.") {
    super(message);
  }
}

export async function notifyUser(params: {
  userId: string;
  type: NotificationType;
  title: string;
  body?: string | undefined;
  data?: Record<string, unknown> | undefined;
}): Promise<void> {
  try {
    await getPrisma().notification.create({
      data: {
        userId: params.userId,
        type: params.type,
        title: params.title.slice(0, 200),
        ...(params.body ? { body: params.body } : {}),
        ...(params.data ? { data: params.data as Prisma.InputJsonValue } : {}),
      },
    });
  } catch (err) {
    console.warn("Non-blocking notification failed:", err instanceof Error ? err.message : "unknown");
  }
}

export async function notifyUsers(params: {
  userIds: string[];
  type: NotificationType;
  title: string;
  body?: string | undefined;
  data?: Record<string, unknown> | undefined;
}): Promise<void> {
  const uniqueIds = [...new Set(params.userIds)].filter(Boolean);
  if (!uniqueIds.length) return;
  try {
    await getPrisma().notification.createMany({
      data: uniqueIds.map((userId) => ({
        userId,
        type: params.type,
        title: params.title.slice(0, 200),
        ...(params.body ? { body: params.body } : {}),
        ...(params.data ? { data: params.data as Prisma.InputJsonValue } : {}),
      })),
    });
  } catch (err) {
    console.warn("Non-blocking batch notification failed:", err instanceof Error ? err.message : "unknown");
  }
}

export async function listNotifications(
  userId: string,
  query: { page: number; pageSize: number; unreadOnly?: "true" | "false" | undefined; type?: NotificationType | undefined },
) {
  const db = getPrisma();
  const where: Prisma.NotificationWhereInput = {
    userId,
    ...(query.unreadOnly === "true" ? { readAt: null } : {}),
    ...(query.type ? { type: query.type } : {}),
  };

  const [total, unreadCount, data] = await Promise.all([
    db.notification.count({ where }),
    db.notification.count({ where: { userId, readAt: null } }),
    db.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);

  return {
    data,
    unreadCount,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      pages: Math.ceil(total / query.pageSize),
    },
  };
}

export async function getUnreadNotificationCount(userId: string): Promise<number> {
  return getPrisma().notification.count({ where: { userId, readAt: null } });
}

export async function getNotificationById(id: string, userId: string) {
  const notification = await getPrisma().notification.findFirst({
    where: { id, userId },
  });
  if (!notification) throw new NotificationNotFoundError();
  return notification;
}

export async function markNotificationRead(id: string, userId: string) {
  const existing = await getPrisma().notification.findFirst({
    where: { id, userId },
    select: { id: true, readAt: true },
  });
  if (!existing) throw new NotificationNotFoundError();

  return getPrisma().notification.update({
    where: { id },
    data: { readAt: existing.readAt ?? new Date() },
  });
}

export async function markAllNotificationsRead(userId: string) {
  const result = await getPrisma().notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  });
  return { updatedCount: result.count };
}

export async function deleteNotification(id: string, userId: string) {
  const existing = await getPrisma().notification.findFirst({
    where: { id, userId },
    select: { id: true },
  });
  if (!existing) throw new NotificationNotFoundError();
  await getPrisma().notification.delete({ where: { id } });
}
