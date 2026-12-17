import { prisma } from "../../database/prisma.js";

import { AppError } from "../../errors/app-error.js";

import type {
  UpdateProfileInput,
} from "./profile.schemas.js";

const profileSelect = {
  displayName: true,
  phone: true,
  organizationName: true,
  organizationType: true,
  preferredLocation: true,
  profileImageUrl: true,
} as const;

export async function getOwnProfile(
  userId: string,
) {
  const profile =
    await prisma.userProfile.findUnique({
      where: {
        userId,
      },

      select: profileSelect,
    });

  if (!profile) {
    throw new AppError({
      statusCode: 404,
      code: "RESOURCE_NOT_FOUND",
      message: "The requested profile was not found.",
    });
  }

  return profile;
}

export async function updateOwnProfile(
  userId: string,
  input: UpdateProfileInput,
) {
  return prisma.$transaction(async (tx) => {
    const result =
      await tx.userProfile.updateMany({
        where: {
          userId,

          user: {
            is: {
              accountStatus: "ACTIVE",
            },
          },
        },

        data: {
          displayName: input.displayName,
          phone: input.phone,
          organizationName:
            input.organizationName,
          organizationType:
            input.organizationType,
          preferredLocation:
            input.preferredLocation,
        },
      });

    if (result.count !== 1) {
      throw new AppError({
        statusCode: 404,
        code: "RESOURCE_NOT_FOUND",
        message:
          "The requested profile was not found.",
      });
    }

    const profile =
      await tx.userProfile.findUniqueOrThrow({
        where: {
          userId,
        },

        select: profileSelect,
      });

    return profile;
  });
}