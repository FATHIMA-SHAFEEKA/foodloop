import { createAccountEmailWorker } from "./modules/email/email.worker.js";
import { loadEmailPayloadCipher } from "./modules/email/email-payload.crypto.js";

import {
  emailConfig,
  emailTransport,
} from "./modules/email/email.service.js";

import { createNotificationWorker } from "./modules/notifications/notification-worker.js";


import app from "./app.js";

import { env } from "./config/env.js";

import {
  prisma,
  connectDatabase,
  disconnectDatabase,
} from "./database/prisma.js";

import {
  startServer,
} from "./lifecycle/server-lifecycle.js";

import { logger } from "./utils/logger.js";

import {
  createExpiryScheduler,
} from "./modules/expiry/expiry.scheduler.js";

async function main(): Promise<void> {
  logger.info("Starting FoodLoop API");

  const emailWorker = env.isTest
    ? undefined
    : createAccountEmailWorker({
        cipher: loadEmailPayloadCipher(),
        transport: emailTransport,
        publicOrigin: emailConfig.publicOrigin,

        intervalMs: 5000,
        batchSize: 10,

        onResult: (result) => {
          if (
            result.scanned > 0 ||
            result.expired > 0 ||
            result.purged > 0
          ) {
            logger.info(
              result,
              "Account email queue batch completed",
            );
          }
        },

        onError: () => {
          logger.error(
            "Account email queue processing failed",
          );
        },
      });

  const lifecycle = await startServer({
    app,
    host: env.host,
    port: env.port,
    shutdownTimeoutMs: env.shutdownTimeoutMs,

    connect: async () => {
      await connectDatabase();

      if (!env.isTest) {
        // Ensure the email queue migration exists
        // before accepting application requests.
        await prisma.accountEmailJob.findFirst({
          select: { id: true },
        });
      }

      logger.info(
        "Database connection established",
      );
    },

    disconnect: async () => {
      await disconnectDatabase();

      logger.info(
        "Database connection closed",
      );
    },
  });

  logger.info(
    {
      host: env.host,
      port: env.port,
    },
    "FoodLoop API started successfully",
  );

  const expiryScheduler = createExpiryScheduler({
    intervalMs: 60000,
    batchSize: 25,

    onResult: (result) => {
      if (result.scanned > 0) {
        logger.info(
          result,
          "Food listing expiry batch completed",
        );
      }
    },

    onError: () => {
      logger.error(
        "Food listing expiry processing failed",
      );
    },
  });

  const notificationWorker = createNotificationWorker({
    intervalMs: 15000,
    batchSize: 50,

    onResult: (result) => {
      if (result.failed > 0) {
        logger.warn(
          {
            scanned: result.scanned,
            failed: result.failed,
          },
          "Notification batch completed with failures",
        );
      }
    },

    onError: () => {
      logger.error(
        "Notification event processing failed",
      );
    },
  });

  let stopping = false;

  async function stop(
    signal: string,
    exitCode = 0,
  ): Promise<void> {
    if (stopping) {
      return;
    }

    stopping = true;

    logger.info(
      { signal },
      "Shutting down FoodLoop API",
    );

    try {
      await lifecycle.shutdown(async () => {
        const results = await Promise.allSettled([
          Promise.resolve().then(
            () => expiryScheduler.stop(),
          ),

          Promise.resolve().then(
            () => notificationWorker.stop(),
          ),

          Promise.resolve().then(
            () => emailWorker?.stop(),
          ),
        ]);

        const failure = results.find(
          (result) => result.status === "rejected",
        );

        if (failure?.status === "rejected") {
          throw failure.reason;
        }
      });

      logger.info(
        "FoodLoop API shutdown completed",
      );

      process.exitCode = exitCode;
    } catch {
      logger.error(
        "FoodLoop API shutdown failed",
      );

      process.exit(1);
    }
  }

  process.once("SIGINT", () => {
    void stop("SIGINT");
  });

  process.once("SIGTERM", () => {
    void stop("SIGTERM");
  });

  lifecycle.server.on("error", () => {
    logger.error("HTTP server error");

    void stop("SERVER_ERROR", 1);
  });

  if (!env.isTest) {
    expiryScheduler.start();
    notificationWorker.start();
    emailWorker?.start();

    logger.info(
      "Notification and account email workers started",
    );

    logger.info(
      "Food listing expiry scheduler started",
    );
  }
}

main().catch(() => {
  logger.fatal(
    "FoodLoop API startup failed. Check application and database configuration.",
  );

  process.exit(1);
});
