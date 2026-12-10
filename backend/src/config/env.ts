import "dotenv/config";

const port = Number(process.env.PORT ?? "5000");
const nodeEnv = process.env.NODE_ENV ?? "development";

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be a valid port number.");
}

if (!["development", "test", "production"].includes(nodeEnv)) {
  throw new Error("Invalid NODE_ENV value.");
}

export const env = Object.freeze({
  port,
  nodeEnv,
  host: process.env.HOST ?? "127.0.0.1",
});
