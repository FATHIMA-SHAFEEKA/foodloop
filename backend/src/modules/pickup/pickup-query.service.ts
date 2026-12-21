import { prisma } from "../../database/prisma.js";
import { AppError } from "../../errors/app-error.js";
import { decryptPickupCode } from "./pickup-crypto.js";

export async function getPickupInformation(
  receiverId: string,
  claimId: string,
) {
  const claim = await prisma.claim.findFirst({
    where: {
      id: claimId,
      receiverId,
      receiver: {
        role: "RECEIVER",
        accountStatus: "ACTIVE",
      },
    },
    select: {
      id: true,
      status: true,
      quantity: true,
      listing: {
        select: {
          id: true,
          title: true,
          status: true,
          pickupDeadline: true,
          pickupAddress: true,
          pickupInstructions: true,
          latitude: true,
          longitude: true,
        },
      },
      pickupVerification: {
        select: {
          codeCiphertext: true,
          keyVersion: true,
          expiresAt: true,
          invalidatedAt: true,
          consumedAt: true,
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
  const credential = claim.pickupVerification;

  if (
    claim.status !== "RESERVED" ||
    claim.listing.status !== "ACTIVE" ||
    claim.listing.pickupDeadline <= now ||
    !credential ||
    credential.expiresAt <= now ||
    credential.invalidatedAt !== null ||
    credential.consumedAt !== null ||
    !credential.codeCiphertext ||
    !credential.keyVersion
  ) {
    throw new AppError({
      statusCode: 409,
      code: "CONFLICT",
      message: "Pickup information is no longer available.",
    });
  }

  const pickupCode = decryptPickupCode(
    claim.id,
    credential.codeCiphertext,
    credential.keyVersion,
  );

  return {
    claimId: claim.id,
    listingId: claim.listing.id,
    title: claim.listing.title,
    quantity: claim.quantity,
    pickupAddress: claim.listing.pickupAddress,
    pickupInstructions: claim.listing.pickupInstructions,
    latitude: claim.listing.latitude,
    longitude: claim.listing.longitude,
    pickupDeadline: claim.listing.pickupDeadline,
    pickupCode,
    codeExpiresAt: credential.expiresAt,
  };
}
