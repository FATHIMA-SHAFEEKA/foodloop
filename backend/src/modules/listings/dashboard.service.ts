import { toListingSummary } from "./listing-summary.mapper.js";

import { prisma } from "../../database/prisma.js";

const PREVIEW_LIMIT = 5;

export async function getDonorDashboard(
  donorId: string,
) {
  const now = new Date();

  const activeWhere = {
    donorId,
    status: "ACTIVE" as const,
    pickupDeadline: { gt: now },
  };

  const [
    inventory,
    collections,
    recentListings,
    upcomingClaims,
  ] = await prisma.$transaction([
    prisma.foodListing.aggregate({
      where: activeWhere,
      _count: { _all: true },
      _sum: {
        availableQuantity: true,
        reservedQuantity: true,
      },
    }),

    prisma.collection.aggregate({
      where: {
        claim: {
          status: "COLLECTED",
          listing: { donorId },
        },
      },
      _count: { _all: true },
      _sum: { quantity: true },
    }),

    prisma.foodListing.findMany({
      where: { donorId },
      select: {
        id: true,
        title: true,
        status: true,
        totalQuantity: true,
        availableQuantity: true,
        reservedQuantity: true,
        collectedQuantity: true,
        unavailableQuantity: true,
        pickupDeadline: true,
        createdAt: true,
      },
      orderBy: [
        { createdAt: "desc" },
        { id: "asc" },
      ],
      take: PREVIEW_LIMIT,
    }),

    prisma.claim.findMany({
      where: {
        status: "RESERVED",
        listing: activeWhere,
      },
      select: {
        id: true,
        quantity: true,
        status: true,
        listing: {
          select: {
            id: true,
            title: true,
            pickupDeadline: true,
          },
        },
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
      },
      orderBy: [
        { listing: { pickupDeadline: "asc" } },
        { id: "asc" },
      ],
      take: PREVIEW_LIMIT,
    }),
  ], {
    isolationLevel: "RepeatableRead",
  });

  return {
    summary: {
      activeListings: inventory._count._all,
      availablePortions:
        inventory._sum.availableQuantity ?? 0,
      reservedPortions:
        inventory._sum.reservedQuantity ?? 0,
      collectedPortions:
        collections._sum.quantity ?? 0,
      completedCollections:
        collections._count._all,
    },
    recentListings,
    upcomingClaims,
  };
}

export async function getReceiverDashboard(
  receiverId: string,
) {
  const now = new Date();

  const eligibleWhere = {
    status: "ACTIVE" as const,
    pickupDeadline: { gt: now },
    availableQuantity: { gt: 0 },
    category: { isActive: true },
    donor: { accountStatus: "ACTIVE" as const },
  };

  const activeClaimWhere = {
    receiverId,
    status: "RESERVED" as const,
    listing: {
      status: "ACTIVE" as const,
      pickupDeadline: { gt: now },
    },
  };

  const [
    availableListings,
    activeReservations,
    collections,
    recommendedListings,
    upcomingClaims,
  ] = await prisma.$transaction([
    prisma.foodListing.count({
      where: eligibleWhere,
    }),

    prisma.claim.count({
      where: activeClaimWhere,
    }),

    prisma.collection.aggregate({
      where: {
        claim: {
          receiverId,
          status: "COLLECTED",
        },
      },
      _count: { _all: true },
      _sum: { quantity: true },
    }),

    prisma.foodListing.findMany({
      where: eligibleWhere,
      select: {
        id: true,
        title: true,
        dietaryType: true,
        availableQuantity: true,
        publicLocation: true,
        pickupDeadline: true,
        category: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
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
      orderBy: [
        { pickupDeadline: "asc" },
        { id: "asc" },
      ],
      take: PREVIEW_LIMIT,
    }),

    prisma.claim.findMany({
      where: activeClaimWhere,
      select: {
        id: true,
        quantity: true,
        status: true,
        reservedAt: true,
        listing: {
          select: {
            id: true,
            title: true,
            publicLocation: true,
            pickupDeadline: true,
          },
        },
      },
      orderBy: [
        { listing: { pickupDeadline: "asc" } },
        { id: "asc" },
      ],
      take: PREVIEW_LIMIT,
    }),
  ], {
    isolationLevel: "RepeatableRead",
  });

  return {
    summary: {
      availableListings,
      activeReservations,
      collectedPortions:
        collections._sum.quantity ?? 0,
      completedCollections:
        collections._count._all,
    },
    recommendedListings: recommendedListings.map(toListingSummary),
    upcomingClaims,
  };
}
