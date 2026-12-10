import "dotenv/config";

function requiredEnv(name: string): string {
  const value = process.env[name];

  if (value === undefined || value.trim() === "") {
    throw new Error(
      `Missing required database environment variable: ${name}`,
    );
  }

  return value;
}

function positiveInteger(
  name: string,
  fallback: number,
  maximum: number,
): number {
  const value = Number(process.env[name] ?? fallback);

  if (
    !Number.isInteger(value) ||
    value < 1 ||
    value > maximum
  ) {
    throw new Error(
      `Invalid database environment variable: ${name}`,
    );
  }

  return value;
}

export const databaseConfig = Object.freeze({
  host: requiredEnv("DB_HOST"),
  port: positiveInteger("DB_PORT", 3306, 65535),
  user: requiredEnv("DB_USER"),
  password: requiredEnv("DB_PASSWORD"),
  database: requiredEnv("DB_NAME"),
  connectionLimit: positiveInteger(
    "DB_CONNECTION_LIMIT",
    5,
    100,
  ),
  timezone: "+00:00",
});
