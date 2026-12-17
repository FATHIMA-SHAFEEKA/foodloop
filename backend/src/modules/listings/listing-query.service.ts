import { toListingSummary } from "./listing-summary.mapper.js";

import { prisma } from "../../database/prisma.js";
import { AppError } from "../../errors/app-error.js";
import type { Prisma } from "../../generated/prisma/client.js";

const publicSelect = {
  id: true,
  title: true,
  description: true,
  dietaryType: true,
  allergenInformation: true,
  storageInformation: true,
  handlingInstructions: true,
  availableQuantity: true,
  preparedAt: true,
  packagedAt: true,
  publicLocation: true,
  pickupDeadline: true,
  status: true,
  createdAt: true,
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
} satisfies Prisma.FoodListingSelect;

const ownerSelect = {
  ...publicSelect,
  donorId: true,
  categoryId: true,
  totalQuantity: true,
  reservedQuantity: true,
  collectedQuantity: true,
  unavailableQuantity: true,
  pickupAddress: true,
  pickupInstructions: true,
  latitude: true,
  longitude: true,
  cancelledAt: true,
  expiredAt: true,
  completedAt: true,
  updatedAt: true,
} satisfies Prisma.FoodListingSelect;

type Pagination = {
  page: number;
  limit: number;
};

export type DiscoveryQuery = Pagination & {
  categoryId?: string | undefined;
  search?: string | undefined;
  location?: string | undefined;
  dietaryType?:
    | "VEGETARIAN"
    | "NON_VEGETARIAN"
    | "VEGAN"
    | "OTHER"
    | "UNKNOWN"
    | undefined;
  sort?: "newest" | "deadline" | "quantity" | undefined;
};

export type OwnerListingQuery = Pagination & {
  status?:
    | "ACTIVE"
    | "COMPLETED"
    | "EXPIRED"
    | "CANCELLED"
    | undefined;
};

function eligibleListings(
  now: Date,
): Prisma.FoodListingWhereInput {
  return {
    status: "ACTIVE",
    pickupDeadline: { gt: now },
    availableQuantity: { gt: 0 },
    category: { isActive: true },
    donor: { accountStatus: "ACTIVE" },
  };
}

function notFound(): never {
  throw new AppError({
    statusCode: 404,
    code: "NOT_FOUND",
    message: "Food listing not found.",
  });
}

export async function browseListings(
  query: DiscoveryQuery,
) {
  const where: Prisma.FoodListingWhereInput = {
    ...eligibleListings(new Date()),
    ...(query.categoryId
      ? { categoryId: query.categoryId }
      : {}),
    ...(query.dietaryType
      ? { dietaryType: query.dietaryType }
      : {}),
    ...(query.location
      ? {
          publicLocation: {
            contains: query.location,
          },
        }
      : {}),
    ...(query.search
      ? {
          OR: [
            { title: { contains: query.search } },
            { description: { contains: query.search } },
          ],
        }
      : {}),
  };

  const orderBy:
    Prisma.FoodListingOrderByWithRelationInput[] =
      query.sort === "deadline"
        ? [{ pickupDeadline: "asc" }, { id: "asc" }]
        : query.sort === "quantity"
          ? [{ availableQuantity: "desc" }, { id: "asc" }]
          : [{ createdAt: "desc" }, { id: "asc" }];

  const [items, total] = await prisma.$transaction([
    prisma.foodListing.findMany({
      where,
      select: publicSelect,
      orderBy,
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.foodListing.count({ where }),
  ], {
    isolationLevel: "RepeatableRead",
  });

  return {
    items: items.map(toListingSummary),
    total,
    page: query.page,
    limit: query.limit,
  };
}

export async function getOwnedListings(
  donorId: string,
  query: OwnerListingQuery,
) {
  const where: Prisma.FoodListingWhereInput = {
    donorId,
    ...(query.status
      ? { status: query.status }
      : {}),
  };

  const [items, total] = await prisma.$transaction([
    prisma.foodListing.findMany({
      where,
      select: ownerSelect,
      orderBy: [
        { createdAt: "desc" },
        { id: "asc" },
      ],
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.foodListing.count({ where }),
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

export async function getListingDetails(
  listingId: string,
  userId: string,
  role: "DONOR" | "RECEIVER",
) {
  if (role === "DONOR") {
    const listing = await prisma.foodListing.findFirst({
      where: {
        id: listingId,
        donorId: userId,
      },
      select: ownerSelect,
    });

    return listing ?? notFound();
  }

  const listing = await prisma.foodListing.findFirst({
    where: {
      id: listingId,
      ...eligibleListings(new Date()),
    },
    select: publicSelect,
  });

  return listing ?? notFound();
}
