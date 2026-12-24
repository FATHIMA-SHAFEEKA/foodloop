import { defineConfig } from "prisma/config";
import { loadDemoEnvironment } from "./prisma/demo-environment.ts";

const { url } = loadDemoEnvironment();

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: { url },
});
