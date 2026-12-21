import { prisma } from "../../database/prisma.js";
import { AppError } from "../../errors/app-error.js";

import type {
  Prisma,
} from "../../generated/prisma/client.js";

import type {
  OwnClaimsQuery,
} from "./claim.schemas.js";

const claimSummarySelect = {
  id: true,
  listingId: true,
  quantity: true,
  status: true,
  acknowledgedAt: true,
  reservedAt: true,
  cancelledAt: true,
  expiredAt: true,
  collectedAt: true,
  listing: {
    select: {
      id: true,
      title: true,
      status: true,
      publicLocation: true,
      pickupDeadline: true,
      donor: {
        select: {
          profile: {
            select: {
              displayName: true,
              organizationName: true,
            },
          },
        },
      },
    },
  },
} satisfies Prisma.ClaimSelect;

export async function getOwnClaims(
  receiverId: string,
  query: OwnClaimsQuery,
) {
  const where: Prisma.ClaimWhereInput = {
    receiverId,
    ...(query.status
      ? { status: query.status }
      : {}),
  };

  const [items, total] = await prisma.$transaction([
    prisma.claim.findMany({
      where,
      select: claimSummarySelect,
      orderBy: [
        { reservedAt: "desc" },
        { id: "asc" },
      ],
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.claim.count({ where }),
  ], {
    isolationLevel: "RepeatableRead",
  });

  return {
    items,
    total,
    page: query.page,
    limit: query.limit,
  };
}

export async function getClaimDetails(
  claimId: string,
  userId: string,
  role: "DONOR" | "RECEIVER",
) {
  const ownership: Prisma.ClaimWhereInput =
    role === "RECEIVER"
      ? { receiverId: userId }
      : { listing: { donorId: userId } };

  const claim = await prisma.claim.findFirst({
    where: {
      id: claimId,
      ...ownership,
    },
    select: {
      ...claimSummarySelect,
      receiver: {
        select: {
          profile: {
            select: {
              displayName: true,
              organizationName: true,
            },
          },
        },
      },
      pickupVerification: {
        select: {
          expiresAt: true,
          verifiedAt: true,
          consumedAt: true,
          invalidatedAt: true,
          verificationExpiresAt: true,
        },
      },
      collection: {
        select: {
          id: true,
          quantity: true,
          collectedAt: true,
        },
      },
    },
  });

  if (!claim) {
    throw new AppError({
      statusCode: 404,
      code: "NOT_FOUND",
      message: "Reservation not found.",
    });
  }

  const now = new Date();

  const active =
    claim.status === "RESERVED" &&
    claim.listing.status === "ACTIVE" &&
    claim.listing.pickupDeadline > now;

  const verification = claim.pickupVerification;

  const pickupAvailable =
    active &&
    verification !== null &&
    verification.expiresAt > now &&
    verification.invalidatedAt === null &&
    verification.consumedAt === null;

  return {
    ...claim,
    permissions: {
      canCancel: role === "RECEIVER" && active,
      canViewPickup: role === "RECEIVER" && pickupAvailable,
      canVerifyPickup: role === "DONOR" && pickupAvailable,
    },
  };
}
