import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { open, readFile, unlink } from "node:fs/promises";
import { join } from "node:path";
import request from "supertest";
import {
  assertDemoDatabaseIdentity,
  demoDirectory,
  demoOrigin,
  loadDemoEnvironment,
} from "./demo-environment.js";

// Load the isolated environment before importing anything that configures
// the application's database, authentication, image storage or HTTP server.
loadDemoEnvironment();

const { prisma, connectDatabase, disconnectDatabase } =
  await import("../src/database/prisma.js");
const { default: app } = await import("../src/app.js");
const { authConfig } = await import("../src/config/auth.js");
const { createSession } = await import("../src/modules/auth/session.service.js");
const { processListingImage } =
  await import("../src/modules/images/image-processing.service.js");
const { readImage } =
  await import("../src/modules/images/image-management.service.js");

const kitchen = "kitchen@foodloop.example.test";
const bakery = "bakery@foodloop.example.test";
const receiverEmail = "receiver@foodloop.example.test";

const photos = [
  { title: "Seasonal fruit boxes", donor: kitchen,
    file: "seasonal-fruit-boxes.webp",
    alt: "Illustrative photo of portioned mango, banana and pineapple fruit boxes" },
  { title: "Assorted bakery pastries", donor: bakery,
    file: "assorted-bakery-pastries.webp",
    alt: "Illustrative photo of golden croissants and assorted bakery pastries" },
  { title: "Vegetable rice lunch packs", donor: kitchen,
    file: "vegetable-rice-lunch-packs.webp",
    alt: "Illustrative photo of takeaway rice, vegetable curry and dhal lunch boxes" },
  { title: "Sealed pantry food packs", donor: kitchen,
    file: "sealed-pantry-food-packs.webp",
    alt: "Illustrative photo of sealed bags of rice, lentils and dry staples" },
  { title: "Fresh bakery bread assortment", donor: bakery,
    file: "fresh-bakery-bread-assortment.webp",
    alt: "Illustrative photo of fresh sliced bread and assorted rolls" },
  { title: "Vegetable sandwich packs", donor: bakery,
    file: "vegetable-sandwich-packs.webp",
    alt: "Illustrative photo of vegetable sandwiches in takeaway packs" },
] as const;

const api = request(app);
type Auth = { userId: string; cookie: string; csrfToken: string };
const temporarySessions: Array<{ userId: string; tokenHash: string }> = [];
let stage = "demo database identity";

async function authenticateFixture(userId: string): Promise<Auth> {
  const session = await createSession(userId);
  temporarySessions.push({
    userId,
    tokenHash: createHash("sha256").update(session.token).digest("hex"),
  });
  const cookie = `${authConfig.sessionCookieName}=${session.token}`;
  const response = await api.get("/api/v1/auth/csrf-token")
    .set("Cookie", cookie).expect(200);
  const csrfToken: string = response.body.data.csrfToken;
  assert.match(csrfToken, /^[a-f0-9]{64}$/);
  return { userId, cookie, csrfToken };
}

async function getFixture(email: string, role: "DONOR" | "RECEIVER") {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, role: true, accountStatus: true },
  });
  assert.ok(user && user.role === role && user.accountStatus === "ACTIVE",
    "Expected active fictional fixture account.");
  return user.id;
}

async function main() {
  await connectDatabase();
  assertDemoDatabaseIdentity(await prisma.$queryRaw<Array<{
    databaseName: string; databaseUser: string; timezone: string;
  }>>`
    SELECT DATABASE() AS databaseName, CURRENT_USER() AS databaseUser,
      @@session.time_zone AS timezone
  `);

  stage = "fixture accounts and listing preflight";
  const donorIds = {
    [kitchen]: await getFixture(kitchen, "DONOR"),
    [bakery]: await getFixture(bakery, "DONOR"),
  };
  const receiverId = await getFixture(receiverEmail, "RECEIVER");

  // Validate all six assets and listings before creating any sessions or
  // writing an image. Never replace an existing, unrelated gallery.
  const prepared = [];
  for (const photo of photos) {
    stage = `preflight: ${photo.title}`;
    const input = await readFile(new URL(`./demo-assets/${photo.file}`, import.meta.url));
    const processed = await processListingImage(input);
    assert.ok(processed.width >= 400 && processed.height >= 400,
      "Demo photograph is too small.");

    const listings = await prisma.foodListing.findMany({
      where: { title: photo.title, donorId: donorIds[photo.donor] },
      select: {
        id: true, donorId: true, description: true, status: true,
        pickupDeadline: true, availableQuantity: true,
        category: { select: { isActive: true } },
        images: { select: { id: true, altText: true } },
      },
    });
    assert.equal(listings.length, 1, "Expected exactly one seeded listing.");
    const listing = listings[0]!;
    assert.ok(
      listing.description.includes("Fictional portfolio demonstration;") &&
      listing.status === "ACTIVE" && listing.pickupDeadline > new Date() &&
      listing.availableQuantity > 0 && listing.category.isActive,
      "Listing must remain an eligible fictional demonstration record.",
    );

    let existingId: string | undefined;
    if (listing.images.length > 0) {
      assert.equal(listing.images.length, 1, "Existing gallery requires manual review.");
      const existing = listing.images[0]!;
      assert.equal(existing.altText, photo.alt, "Existing image requires manual review.");
      const bytes = await readImage({
        userId: listing.donorId, role: "DONOR",
      }, listing.id, existing.id);
      assert.ok(bytes.equals(processed.buffer), "Existing image content differs.");
      existingId = existing.id;
    }

    prepared.push({ photo, listing, input, processed, existingId });
  }
  console.log("PASS: All six demo assets, owners and active listings validated.");

  stage = "temporary authentication";
  const donors: Record<string, Auth> = {
    [kitchen]: await authenticateFixture(donorIds[kitchen]),
    [bakery]: await authenticateFixture(donorIds[bakery]),
  };
  const receiver = await authenticateFixture(receiverId);
  let uploaded = 0;
  let reused = 0;

  for (const { photo, listing, input, processed, existingId } of prepared) {
    stage = `image upload: ${photo.title}`;
    const owner = donors[photo.donor]!;
    const unrelated = donors[photo.donor === kitchen ? bakery : kitchen]!;
    const galleryPath = `/api/v1/listings/${listing.id}/images`;
    let imageId = existingId;

    if (imageId === undefined) {
      // Use the exact authenticated multipart endpoint used by the UI.
      // It performs CSRF, ownership, image processing, storage and audit checks.
      const response = await api.post(galleryPath)
        .set("Cookie", owner.cookie)
        .set("Origin", demoOrigin)
        .set("X-CSRF-Token", owner.csrfToken)
        .field("altText", photo.alt)
        .attach("image", input, { filename: photo.file, contentType: "image/webp" })
        .expect(201);
      const newId: string = response.body.data.id;
      assert.match(newId, /^[a-f0-9-]{36}$/i);
      imageId = newId;
      uploaded++;
    } else {
      reused++;
    }

    stage = `image API verification: ${photo.title}`;
    const contentPath = `${galleryPath}/${imageId}/content`;
    for (const account of [owner, receiver]) {
      const gallery = await api.get(galleryPath)
        .set("Cookie", account.cookie).expect(200);
      assert.equal(gallery.body.data.length, 1);
      const image = gallery.body.data[0];
      assert.equal(image.id, imageId);
      assert.equal(image.altText, photo.alt);
      assert.equal(image.imageUrl, contentPath);
      assert.equal(image.storageKey, undefined);
      assert.match(gallery.headers["cache-control"] ?? "", /no-store/);

      const content = await api.get(contentPath)
        .set("Cookie", account.cookie).expect(200);
      assert.match(content.headers["content-type"] ?? "", /^image\/webp/);
      assert.match(content.headers["cache-control"] ?? "", /no-store/);
      assert.equal(content.headers["x-content-type-options"], "nosniff");
      assert.ok(Buffer.isBuffer(content.body) && content.body.equals(processed.buffer),
        "Served photograph differs from the validated image.");
    }

    await api.get(contentPath).expect(401);
    await api.get(contentPath).set("Cookie", unrelated.cookie).expect(404);
    console.log(`PASS: ${photo.title} — ${existingId ? "reused" : "uploaded"}, gallery and access verified.`);
  }

  stage = "final image count";
  const imageCount = await prisma.foodListingImage.count({
    where: { listingId: { in: prepared.map(({ listing }) => listing.id) } },
  });
  assert.equal(imageCount, photos.length);
  console.log(`PASS: Six listing photographs verified (${uploaded} uploaded, ${reused} already installed).`);
  console.log("PASS: Guest and unrelated donor image access rejected.");
}

const lockPath = join(demoDirectory, "demo-images.lock");
let lock: Awaited<ReturnType<typeof open>> | undefined;
try {
  stage = "exclusive demo image import";
  lock = await open(lockPath, "wx");
  stage = "demo database identity";
  await main();
} catch {
  // Never log HTTP bodies, session tokens, credentials or connection URLs.
  console.error(`Demo photography stopped at: ${stage}. No records were reset or overwritten.`);
  process.exitCode = 1;
} finally {
  try {
    if (temporarySessions.length > 0) {
      await prisma.session.updateMany({
        where: { OR: temporarySessions, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      const remaining = await prisma.session.count({
        where: { OR: temporarySessions, revokedAt: null },
      });
      assert.equal(remaining, 0);
      console.log("PASS: Temporary image verification sessions revoked.");
    }
  } catch {
    console.error("Temporary session cleanup requires review.");
    process.exitCode = 1;
  } finally {
    try {
      await disconnectDatabase();
    } finally {
      if (lock) {
        await lock.close();
        await unlink(lockPath);
      }
    }
  }
}
