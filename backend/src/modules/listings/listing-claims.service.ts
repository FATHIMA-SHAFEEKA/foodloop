import { prisma } from "../../database/prisma.js";
import { AppError } from "../../errors/app-error.js";

export async function getAssociatedClaims(
  donorId: string,
  listingId: string,
  page: number,
  limit: number,
) {
  return prisma.$transaction(async (tx) => {
    const listing = await tx.foodListing.findFirst({
      where: {
        id: listingId,
        donorId,
      },
      select: {
        id: true,
      },
    });

    if (!listing) {
      throw new AppError({
        statusCode: 404,
        code: "NOT_FOUND",
        message: "Food listing not found.",
      });
    }

    const where = {
      listingId,
      listing: { donorId },
    };

    const items = await tx.claim.findMany({
      where,
      select: {
        id: true,
        quantity: true,
        status: true,
        reservedAt: true,
        collectedAt: true,
        cancelledAt: true,
        expiredAt: true,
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
        { reservedAt: "desc" },
        { id: "asc" },
      ],
      skip: (page - 1) * limit,
      take: limit,
    });

    const total = await tx.claim.count({
      where,
    });

    return {
      items,
      total,
      page,
      limit,
    };
  }, {
    isolationLevel: "RepeatableRead",
  });
}
