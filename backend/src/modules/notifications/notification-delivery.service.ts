import { createHash } from "node:crypto";

import { prisma } from "../../database/prisma.js";

import type {
  NotificationType,
} from "../../generated/prisma/enums.js";

export type NotificationEvent = {
  eventId: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  entityType: string;
  entityId: string;
  occurredAt: Date;
};

export function notificationId(
  event: Pick<
    NotificationEvent,
    "eventId" | "userId" | "type"
  >,
): string {
  const hex = createHash("sha256")
    .update(
      JSON.stringify([
        "foodloop-notification-v1",
        event.eventId,
        event.userId,
        event.type,
      ]),
    )
    .digest("hex");

  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    "8" + hex.slice(13, 16),
    "8" + hex.slice(17, 20),
    hex.slice(20, 32),
  ].join("-");
}

export async function deliverNotification(
  event: NotificationEvent,
) {
  const id = notificationId(event);

  await prisma.notification.createMany({
    data: [
      {
        id,
        userId: event.userId,
        type: event.type,
        title: event.title,
        message: event.message,
        entityType: event.entityType,
        entityId: event.entityId,
        createdAt: event.occurredAt,
      },
    ],
    skipDuplicates: true,
  });

  return prisma.notification.findUniqueOrThrow({
    where: { id },

    select: {
      id: true,
      userId: true,
      type: true,
      readAt: true,
      createdAt: true,
    },
  });
}
