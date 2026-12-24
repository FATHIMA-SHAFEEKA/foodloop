import { defineConfig } from "prisma/config";
import { readReleaseMigrationUrl } from "./src/config/release.ts";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: readReleaseMigrationUrl(process.env),
  },
});
