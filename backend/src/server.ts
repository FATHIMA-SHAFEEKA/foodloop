
import app from "./app.js";

import { env } from "./config/env.js";

import {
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

  const lifecycle = await startServer({
    app,
    host: env.host,
    port: env.port,
    shutdownTimeoutMs: env.shutdownTimeoutMs,

    connect: async () => {
      await connectDatabase();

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
      await expiryScheduler.stop();

      await lifecycle.shutdown();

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
