import { Router } from "express";
import { z } from "zod";

import { prisma } from "../../database/prisma.js";
import { AppError } from "../../errors/app-error.js";

import {
  authenticate,
} from "../../middleware/authenticate.middleware.js";

import {
  authorize,
} from "../../middleware/authorize.middleware.js";

import {
  requireTrustedOrigin,
} from "../../middleware/origin.middleware.js";

import {
  requireCsrf,
} from "../../middleware/csrf.middleware.js";

import {
  requireJson,
} from "../../middleware/content-type.middleware.js";

import {
  validate,
} from "../../middleware/validate.middleware.js";

import {
  getAuthenticatedUser,
} from "../../utils/authenticated-user.js";

import {
  getValidatedData,
} from "../../utils/validated-data.js";

import {
  sendSuccess,
  sendPaginated,
} from "../../utils/api-response.js";

const querySchema = z.object({
  page: z.coerce.number().int().min(1)
    .max(1000000).default(1),

  limit: z.coerce.number().int().min(1)
    .max(100).default(20),

  status: z.enum(["all", "unread", "read"])
    .default("all"),
}).strict();

const paramsSchema = z.object({
  id: z.uuid(),
}).strict();

const emptyBodySchema = z.object({}).strict();

type NotificationQuery = z.infer<typeof querySchema>;

const notificationSelect = {
  id: true,
  type: true,
  title: true,
  message: true,
  entityType: true,
  entityId: true,
  readAt: true,
  createdAt: true,
} as const;

const router = Router();

router.use(
  authenticate,
  authorize("DONOR", "RECEIVER"),
);

router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

router.get(
  "/",
  validate(querySchema, "query"),
  async (_req, res) => {
    const { userId } = getAuthenticatedUser(res);

    const query =
      getValidatedData<NotificationQuery>(res, "query");

    const where = {
      userId,

      ...(query.status === "unread"
        ? { readAt: null }
        : query.status === "read"
          ? { readAt: { not: null } }
          : {}),
    };

    const [items, total] = await prisma.$transaction(
      [
        prisma.notification.findMany({
          where,
          select: notificationSelect,

          orderBy: [
            { createdAt: "desc" },
            { id: "asc" },
          ],

          skip: (query.page - 1) * query.limit,
          take: query.limit,
        }),

        prisma.notification.count({ where }),
      ],
      { isolationLevel: "RepeatableRead" },
    );

    sendPaginated(res, items, {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    });
  },
);

router.get(
  "/unread-count",
  async (_req, res) => {
    const { userId } = getAuthenticatedUser(res);

    const unreadCount = await prisma.notification.count({
      where: {
        userId,
        readAt: null,
      },
    });

    sendSuccess(res, { unreadCount });
  },
);

router.patch(
  "/read-all",
  requireTrustedOrigin,
  requireCsrf,
  requireJson,
  validate(emptyBodySchema),
  async (_req, res) => {
    const { userId } = getAuthenticatedUser(res);

    const result = await prisma.notification.updateMany({
      where: {
        userId,
        readAt: null,
      },

      data: {
        readAt: new Date(),
      },
    });

    sendSuccess(res, {
      updatedCount: result.count,
    });
  },
);

router.patch(
  "/:id/read",
  requireTrustedOrigin,
  requireCsrf,
  requireJson,
  validate(paramsSchema, "params"),
  validate(emptyBodySchema),
  async (req, res) => {
    const { userId } = getAuthenticatedUser(res);

    const id = paramsSchema.parse(req.params).id;

    const notification = await prisma.$transaction(
      async (tx) => {
        await tx.notification.updateMany({
          where: {
            id,
            userId,
            readAt: null,
          },

          data: {
            readAt: new Date(),
          },
        });

        const item = await tx.notification.findFirst({
          where: { id, userId },
          select: notificationSelect,
        });

        if (!item) {
          throw new AppError({
            statusCode: 404,
            code: "NOT_FOUND",
            message: "Notification not found.",
          });
        }

        return item;
      },
    );

    sendSuccess(res, notification);
  },
);

export default router;
