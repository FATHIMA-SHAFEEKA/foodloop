import { prisma } from "../../database/prisma.js";

import {
  deliverNotification,
  type NotificationEvent,
} from "./notification-delivery.service.js";

export const supportedClaimEvents = [
  "CLAIM_CREATED",
  "CLAIM_CANCELLED",
  "CLAIM_EXPIRED",
  "COLLECTION_CONFIRMED",
] as const;

type ClaimEvent = {
  id: string;
  action: string;
  entityId: string;
  createdAt: Date;
};

export async function projectClaimEvent(
  event: ClaimEvent,
): Promise<NotificationEvent[]> {
  const claim = await prisma.claim.findUnique({
    where: {
      id: event.entityId,
    },

    select: {
      id: true,
      receiverId: true,
      quantity: true,

      listing: {
        select: {
          id: true,
          donorId: true,
          title: true,
        },
      },
    },
  });

  if (!claim) {
    return [];
  }

  const common = {
    eventId: event.id,
    entityType: "CLAIM",
    entityId: claim.id,
    occurredAt: event.createdAt,
  };

  const title = claim.listing.title;
  const quantity = claim.quantity;

  switch (event.action) {
    case "CLAIM_CREATED":
      return [
        {
          ...common,
          userId: claim.listing.donorId,
          type: "CLAIM_CREATED",
          title: "New food reservation",
          message:
            `${quantity} portions of ${title} were reserved.`,
        },
        {
          ...common,
          userId: claim.receiverId,
          type: "CLAIM_CONFIRMED",
          title: "Reservation confirmed",
          message:
            `Your reservation for ${quantity} portions of ${title} is confirmed.`,
        },
      ];

    case "CLAIM_CANCELLED": {
      const audit = await prisma.auditLog.findUnique({
        where: { id: event.id },
        select: { metadata: true },
      });

      const metadata = audit?.metadata;

      const listingCancelled =
        metadata !== null &&
        typeof metadata === "object" &&
        !Array.isArray(metadata) &&
        metadata.reason === "LISTING_CANCELLED";

      if (listingCancelled) {
        return [
          {
            ...common,
            userId: claim.receiverId,
            type: "LISTING_CANCELLED",
            title: "Food listing cancelled",
            message:
              `The donor cancelled ${title}. Your reservation is no longer active.`,
          },
        ];
      }

      return [
        {
          ...common,
          userId: claim.listing.donorId,
          type: "CLAIM_CANCELLED",
          title: "Reservation cancelled",
          message:
            `A reservation for ${title} was cancelled.`,
        },
        {
          ...common,
          userId: claim.receiverId,
          type: "CLAIM_CANCELLED",
          title: "Reservation cancelled",
          message:
            `Your reservation for ${title} was cancelled.`,
        },
      ];

    }

    case "CLAIM_EXPIRED":
      return [
        {
          ...common,
          userId: claim.receiverId,
          type: "CLAIM_EXPIRED",
          title: "Reservation expired",
          message:
            `The pickup deadline for ${title} has passed.`,
        },
      ];

    case "COLLECTION_CONFIRMED":
      return [
        {
          ...common,
          userId: claim.listing.donorId,
          type: "COLLECTION_CONFIRMED",
          title: "Food collection completed",
          message:
            `${quantity} portions of ${title} were collected.`,
        },
        {
          ...common,
          userId: claim.receiverId,
          type: "COLLECTION_CONFIRMED",
          title: "Collection confirmed",
          message:
            `Your collection of ${title} is complete.`,
        },
      ];

    default:
      return [];
  }
}

export async function processClaimNotification(
  event: ClaimEvent,
  deliver: typeof deliverNotification = deliverNotification,
): Promise<number> {
  const notifications = await projectClaimEvent(event);

  for (const notification of notifications) {
    await deliver(notification);
  }

  return notifications.length;
}
