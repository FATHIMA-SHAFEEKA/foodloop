import { PrismaMariaDb } from "@prisma/adapter-mariadb";

import { PrismaClient } from "../generated/prisma/client.js";

import { databaseConfig } from "../config/database.js";
import { env } from "../config/env.js";
import { readDatabaseTls } from "../config/release.js";

const isLocalDatabase = [
  "127.0.0.1",
  "localhost",
  "::1",
].includes(databaseConfig.host);

const databaseTls = readDatabaseTls(
  process.env,
  env.isProduction,
  databaseConfig.host,
);

const adapter = new PrismaMariaDb({
  ...(databaseTls ? { ssl: databaseTls } : {}),
  host: databaseConfig.host,
  port: databaseConfig.port,
  user: databaseConfig.user,
  password: databaseConfig.password,
  database: databaseConfig.database,
  connectionLimit: databaseConfig.connectionLimit,
  timezone: databaseConfig.timezone,

  // Local development only.
  // Production must use a trusted, secure connection.
  allowPublicKeyRetrieval:
    !env.isProduction && isLocalDatabase,
});

export const prisma = new PrismaClient({
  adapter,
  log: [],
});

export async function connectDatabase(): Promise<void> {
  await prisma.$connect();

  // Verify that the database can execute queries
  // before reporting successful application startup.
  await prisma.$queryRaw`SELECT 1`;
}

export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
}
