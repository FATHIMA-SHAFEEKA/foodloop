
import "dotenv/config";
import { z } from "zod";
import { validatePickupConfiguration } from "./pickup.js";
import { parseEmailConfiguration } from "./email.js";

const environmentSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),

  HOST: z.string().trim().min(1).default("127.0.0.1"),

  PORT: z.coerce
    .number()
    .int()
    .min(1)
    .max(65535)
    .default(5000),

  SHUTDOWN_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(60000)
    .default(10000),

  LOG_LEVEL: z
    .enum([
      "fatal",
      "error",
      "warn",
      "info",
      "debug",
      "trace",
      "silent",
    ])
    .default("info"),
});

export function parseEnvironment(
  input: NodeJS.ProcessEnv,
) {
  const result = environmentSchema.safeParse(input);

  if (!result.success) {
    const invalidFields = [
      ...new Set(
        result.error.issues.map((issue) =>
          issue.path.join("."),
        ),
      ),
    ];

    throw new Error(
      `Invalid application environment configuration: ${invalidFields.join(", ")}`,
    );
  }

  const config = result.data;

  if (config.NODE_ENV === "production") {
    validatePickupConfiguration(input);
    parseEmailConfiguration(input, true);
  }

  return Object.freeze({
    nodeEnv: config.NODE_ENV,
    host: config.HOST,
    port: config.PORT,
    shutdownTimeoutMs: config.SHUTDOWN_TIMEOUT_MS,
    logLevel: config.LOG_LEVEL,
    isProduction: config.NODE_ENV === "production",
    isTest: config.NODE_ENV === "test",
  });
}

export const env = parseEnvironment(process.env);
