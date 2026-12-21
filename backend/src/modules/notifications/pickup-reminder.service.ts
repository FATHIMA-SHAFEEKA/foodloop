import { prisma } from "../../database/prisma.js";

import {
  lockFoodListing,
  runTransaction,
} from "../../database/transaction.js";

import {
  notificationId,
  type NotificationEvent,
} from "./notification-delivery.service.js";

const REMINDER_WINDOW_MS = 60 * 60 * 1000;

export async function processPickupReminders(
  now = new Date(),
  batchSize = 50,
) {
  if (
    !Number.isInteger(batchSize) ||
    batchSize < 1 ||
    batchSize > 100
  ) {
    throw new RangeError("Invalid reminder batch size.");
  }

  const windowEnd = new Date(
    now.getTime() + REMINDER_WINDOW_MS,
  );

  const claims = await prisma.$queryRaw<
    Array<{ id: string; listingId: string }>
  >`
    SELECT
      c.id,
      c.listing_id AS listingId
    FROM claims c
    INNER JOIN food_listings l
      ON l.id = c.listing_id
    INNER JOIN users u
      ON u.id = c.receiver_id
    WHERE c.status = 'RESERVED'
      AND u.account_status = 'ACTIVE'
      AND l.status = 'ACTIVE'
      AND l.pickup_deadline > ${now}
      AND l.pickup_deadline <= ${windowEnd}
      AND NOT EXISTS (
        SELECT 1
        FROM notifications n
        WHERE n.user_id = c.receiver_id
          AND n.entity_type = 'CLAIM'
          AND n.entity_id = c.id
          AND n.type = 'PICKUP_REMINDER'
      )
    ORDER BY l.pickup_deadline ASC, c.id ASC
    LIMIT ${batchSize}
  `;

  const result = {
    scanned: claims.length,
    delivered: 0,
    failed: 0,
  };

  for (const candidate of claims) {
    try {
      const delivered = await runTransaction(async (tx) => {
        await lockFoodListing(tx, candidate.listingId);

        const currentTime = new Date();

        const claim = await tx.claim.findFirst({
          where: {
            id: candidate.id,
            listingId: candidate.listingId,
            status: "RESERVED",
            receiver: {
              accountStatus: "ACTIVE",
            },
            listing: {
              status: "ACTIVE",
              pickupDeadline: {
                gt: currentTime,
                lte: new Date(
                  currentTime.getTime() + REMINDER_WINDOW_MS,
                ),
              },
            },
          },
          select: {
            id: true,
            receiverId: true,
            listing: {
              select: { title: true },
            },
          },
        });

        if (!claim) {
          return false;
        }

        const event: NotificationEvent = {
          eventId: `pickup-reminder:${claim.id}`,
          userId: claim.receiverId,
          type: "PICKUP_REMINDER",
          title: "Upcoming food pickup",
          message:
            `Your pickup deadline for ${claim.listing.title} ` +
            "is approaching. Open your reservation for details.",
          entityType: "CLAIM",
          entityId: claim.id,
          occurredAt: currentTime,
        };

        const inserted = await tx.notification.createMany({
          data: [{
            id: notificationId(event),
            userId: event.userId,
            type: event.type,
            title: event.title,
            message: event.message,
            entityType: event.entityType,
            entityId: event.entityId,
            createdAt: event.occurredAt,
          }],
          skipDuplicates: true,
        });

        return inserted.count === 1;
      });

      if (delivered) {
        result.delivered += 1;
      }
    } catch {
      result.failed += 1;
    }
  }

  return result;
}