import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import express from "express";
import request from "supertest";
import {
  createFrontendHosting,
} from "../../src/middleware/frontend-hosting.middleware.js";

let directory: string;
let app: express.Express;

before(async () => {
  directory = await mkdtemp(
    join(tmpdir(), "foodloop-hosting-"),
  );

  await mkdir(join(directory, "assets"));

  await writeFile(
    join(directory, "index.html"),
    "<html><body>FoodLoop release</body></html>",
  );

  await writeFile(
    join(directory, "assets", "app.js"),
    "console.log('FoodLoop');",
  );

  app = express();

  app.get("/api/v1/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use(createFrontendHosting(directory));

  app.use((_req, res) => {
    res.status(404).json({ error: "Not found" });
  });
});

after(async () => {
  if (directory) {
    await rm(directory, {
      recursive: true,
      force: true,
    });
  }
});

test("REL-U001: serves the frontend homepage", async () => {
  await request(app)
    .get("/")
    .set("Accept", "text/html")
    .expect(200)
    .expect(/FoodLoop release/);
});

test("REL-U002: supports direct frontend navigation", async () => {
  await request(app)
    .get("/receiver/dashboard")
    .set("Accept", "text/html")
    .expect(200)
    .expect(/FoodLoop release/);
});

test("REL-U003: serves compiled frontend assets", async () => {
  await request(app)
    .get("/assets/app.js")
    .expect(200)
    .expect(/FoodLoop/);
});

test("REL-U004: preserves existing API routes", async () => {
  const response = await request(app)
    .get("/api/v1/health")
    .expect(200);

  assert.equal(response.body.status, "ok");
});

test("REL-U005: unknown API routes never return the SPA", async () => {
  await request(app)
    .get("/api/v1/unknown")
    .set("Accept", "text/html")
    .expect(404);
});

test("REL-U006: missing assets return not found", async () => {
  await request(app)
    .get("/assets/missing.js")
    .set("Accept", "text/html")
    .expect(404);
});

test("REL-U007: non-navigation requests do not return HTML", async () => {
  await request(app)
    .get("/unknown")
    .set("Accept", "application/json")
    .expect(404);
});

test("REL-U008: frontend fallback rejects POST requests", async () => {
  await request(app)
    .post("/receiver/dashboard")
    .set("Accept", "text/html")
    .expect(404);
});

test("REL-U009: refuses an unavailable frontend build", () => {
  assert.throws(() => {
    createFrontendHosting(
      join(directory, "unavailable"),
    );
  });
});

test("REL-U010: missing dotfiles are not served as the SPA", async () => {
  await request(app)
    .get("/.env")
    .set("Accept", "text/html")
    .expect(404);
});
