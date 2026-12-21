import { prisma } from "../../database/prisma.js";

export async function getPersonalImpact(
  userId: string,
  role: "DONOR" | "RECEIVER",
) {
  const isDonor = role === "DONOR";

  const ownership = isDonor
    ? { listing: { donorId: userId } }
    : { receiverId: userId };

  const now = new Date();

  const monthStart = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      1,
    ),
  );

  return prisma.$transaction(
    async (tx) => {
      const collectionWhere = {
        claim: {
          ...ownership,
          status: "COLLECTED" as const,
        },
      };

      const lifetime = await tx.collection.aggregate({
        where: collectionWhere,
        _count: { _all: true },
        _sum: { quantity: true },
      });

      const monthly = await tx.collection.aggregate({
        where: {
          ...collectionWhere,
          collectedAt: {
            gte: monthStart,
            lte: now,
          },
        },
        _count: { _all: true },
        _sum: { quantity: true },
      });

      const totalActivity = isDonor
        ? await tx.foodListing.count({
            where: { donorId: userId },
          })
        : await tx.claim.count({
            where: { receiverId: userId },
          });

      return {
        role,

        lifetime: {
          portions: lifetime._sum.quantity ?? 0,
          completedCollections: lifetime._count._all,
        },

        currentMonth: {
          portions: monthly._sum.quantity ?? 0,
          completedCollections: monthly._count._all,
          startsAt: monthStart.toISOString(),
        },

        totalActivity,

        activityType: isDonor
          ? "LISTINGS_PUBLISHED"
          : "RESERVATIONS_MADE",

        generatedAt: now.toISOString(),
      };
    },
    {
      isolationLevel: "RepeatableRead",
    },
  );
}
