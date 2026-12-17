import type { RequestHandler } from "express";

import { authConfig } from "../../config/auth.js";
import { prisma } from "../../database/prisma.js";
import { AppError } from "../../errors/app-error.js";

import {
  sendNoContent,
} from "../../utils/api-response.js";

import {
  hashSessionToken,
  isValidSessionToken,
} from "./session.service.js";

import {
  verifyCsrfToken,
} from "./csrf.service.js";

import {
  clearSessionCookie,
} from "./session-cookie.js";

export const logoutController: RequestHandler =
  async (req, res) => {
    res.setHeader(
      "Cache-Control",
      "no-store",
    );

    const sessionToken: unknown =
      req.cookies?.[authConfig.sessionCookieName];

    if (isValidSessionToken(sessionToken)) {
      const tokenHash =
        hashSessionToken(sessionToken);

      const session =
        await prisma.session.findUnique({
          where: {
            tokenHash,
          },

          select: {
            id: true,
            userId: true,
            revokedAt: true,
            expiresAt: true,
            createdAt: true,
            lastUsedAt: true,

            user: {
              select: {
                accountStatus: true,
                role: true,
              },
            },
          },
        });

      if (session && session.revokedAt === null) {
        const submittedToken =
          req.get("X-CSRF-Token");

        const validCsrf = verifyCsrfToken(
          sessionToken,
          submittedToken,
        );

        const now = new Date();

        const idleCutoff = new Date(
          now.getTime() -
            authConfig.sessionIdleLifetimeMs,
        );

        const lastActivity =
          session.lastUsedAt ??
          session.createdAt;

        const supportedRole =
          session.user.role === "DONOR" ||
          session.user.role === "RECEIVER";

        const isActive =
          session.expiresAt > now &&
          lastActivity > idleCutoff &&
          session.user.accountStatus === "ACTIVE" &&
          supportedRole;

        if (!validCsrf && isActive) {
          throw new AppError({
            statusCode: 403,
            code: "FORBIDDEN",
            message: "CSRF validation failed.",
          });
        }

        if (validCsrf) {
          await prisma.session.updateMany({
            where: {
              id: session.id,
              userId: session.userId,
              revokedAt: null,
            },

            data: {
              revokedAt: now,
            },
          });
        }
      }
    }

    clearSessionCookie(res);

    sendNoContent(res);
  };