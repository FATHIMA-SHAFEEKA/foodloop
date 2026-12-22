import type { RequestHandler } from "express";

import { prisma } from "../../database/prisma.js";
import { AppError } from "../../errors/app-error.js";

import {
  sendSuccess,
} from "../../utils/api-response.js";

import {
  getAuthenticatedUser,
} from "../../utils/authenticated-user.js";

export const currentAccountController: RequestHandler =
  async (_req, res) => {
    const identity = getAuthenticatedUser(res);

    const account = await prisma.user.findFirst({
      where: {
        id: identity.userId,
        accountStatus: "ACTIVE",
        role: identity.role,
      },

      select: {
        id: true,
        email: true,
        role: true,
        emailVerifiedAt: true,

        profile: {
          select: {
            displayName: true,
            phone: true,
            organizationName: true,
            organizationType: true,
            preferredLocation: true,
            profileImageUrl: true,
          },
        },
      },
    });

    if (!account) {
      throw new AppError({
        statusCode: 401,
        code: "AUTHENTICATION_REQUIRED",
        message: "Authentication is required.",
      });
    }

    res.setHeader(
      "Cache-Control",
      "no-store",
    );

    sendSuccess(res, account);
  };