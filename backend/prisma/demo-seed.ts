import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import request from "supertest";
import {
  assertDemoDatabaseIdentity,
  demoOrigin,
  loadDemoEnvironment,
} from "./demo-environment.js";

const { accountPassword } = loadDemoEnvironment();

const { prisma, connectDatabase, disconnectDatabase } =
  await import("../src/database/prisma.js");
const { default: app } = await import("../src/app.js");
const { authConfig } = await import("../src/config/auth.js");
const { hashPassword } = await import("../src/modules/auth/password.service.js");
const { createSession } = await import("../src/modules/auth/session.service.js");
const { createNotificationWorker } =
  await import("../src/modules/notifications/notification-worker.js");

const api = request(app);
const root = "/api/v1";

type Account = { id: string; email: string; cookie: string; csrfToken: string };
type Role = "DONOR" | "RECEIVER";
type Dietary = "VEGETARIAN" | "NON_VEGETARIAN" | "VEGAN" | "OTHER" | "UNKNOWN";

const categories = [
  { slug: "cooked-meals", name: "Cooked meals" },
  { slug: "bakery-items", name: "Bakery items" },
  { slug: "fruits-and-vegetables", name: "Fruits and vegetables" },
  { slug: "packaged-food", name: "Packaged food" },
  { slug: "other", name: "Other" },
] as const;
type CategorySlug = (typeof categories)[number]["slug"];
const categoryIds = new Map<CategorySlug, string>();

type ListingSpec = {
  title: string;
  category: CategorySlug;
  quantity: number;
  dietary: Dietary;
  description: string;
  allergens: string;
  area: string;
  hours: number;
};

let stage = "database identity";

function get(account: Account, path: string) {
  return api.get(root + path).set("Cookie", account.cookie);
}

function mutation(account: Account, path: string, method: "post" | "patch" = "post") {
  return api[method](root + path)
    .set("Origin", demoOrigin)
    .set("Cookie", account.cookie)
    .set("X-CSRF-Token", account.csrfToken)
    .set("Idempotency-Key", randomUUID())
    .set("Content-Type", "application/json");
}

async function createAccount(
  name: string, email: string, role: Role,
  organizationName: string, organizationType: string, area: string,
): Promise<Account> {
  const account = await prisma.user.create({
    data: {
      email,
      role,
      accountStatus: "ACTIVE",
      passwordHash: await hashPassword(accountPassword),
      // Synthetic local fixture: no real mailbox was verified.
      emailVerifiedAt: new Date(),
      profile: {
        create: { displayName: name, organizationName, organizationType, preferredLocation: area },
      },
    },
    select: { id: true, email: true },
  });

  const session = await createSession(account.id);
  const cookie = `${authConfig.sessionCookieName}=${session.token}`;
  const response = await api.get(root + "/auth/csrf-token").set("Cookie", cookie).expect(200);
  const csrfToken: string = response.body.data.csrfToken;
  assert.match(csrfToken, /^[a-f0-9]{64}$/);
  return { ...account, cookie, csrfToken };
}

async function publish(account: Account, spec: ListingSpec): Promise<string> {
  stage = `publication: ${spec.title}`;
  const categoryId = categoryIds.get(spec.category);
  assert.ok(categoryId);
  const response = await mutation(account, "/listings").send({
    title: spec.title,
    description: spec.description + " Fictional portfolio demonstration; not available for real pickup.",
    categoryId,
    dietaryType: spec.dietary,
    allergenInformation: spec.allergens,
    storageInformation: "Illustrative demo record only. No physical food is stored.",
    handlingInstructions: "Demo listing — do not arrange a real collection.",
    totalQuantity: spec.quantity,
    publicLocation: spec.area,
    pickupAddress: "Fictional demonstration collection desk (no real address)",
    pickupInstructions: "This is a simulated pickup for the portfolio demonstration.",
    pickupDeadline: new Date(Date.now() + spec.hours * 3_600_000).toISOString(),
  }).expect(201);
  const id: string = response.body.data.id;
  assert.equal(typeof id, "string");
  return id;
}

async function reserve(receiver: Account, listingId: string, quantity: number): Promise<string> {
  stage = "reservation";
  const response = await mutation(receiver, "/claims")
    .send({ listingId, quantity, acknowledged: true }).expect(201);
  const id: string = response.body.data.id;
  assert.equal(typeof id, "string");
  return id;
}

async function collect(donor: Account, receiver: Account, claimId: string) {
  stage = "verified collection";
  const response = await get(receiver, `/claims/${claimId}/pickup-code`).expect(200);
  const code: string = response.body.data.pickupCode;
  assert.match(code, /^[0-9]{6}$/);
  await mutation(donor, "/pickup/verify").send({ claimId, code }).expect(200);
  await mutation(donor, `/claims/${claimId}/collect`).send({}).expect(200);
}

async function main() {
  await connectDatabase();
  assertDemoDatabaseIdentity(await prisma.$queryRaw<Array<{
    databaseName: string; databaseUser: string; timezone: string;
  }>>`
    SELECT DATABASE() AS databaseName, CURRENT_USER() AS databaseUser,
      @@session.time_zone AS timezone
  `);

  stage = "empty database guard";
  // This operation is intentionally one-time. Never delete, reset, or overwrite
  // existing data, even inside the demonstration database.
  assert.equal(await prisma.user.count(), 0, "Demo accounts already exist.");
  assert.equal(await prisma.foodListing.count(), 0, "Demo listings already exist.");
  assert.equal(await prisma.auditLog.count(), 0, "Demo audit history already exists.");
  console.log("PASS: Empty isolated demonstration database verified.");

  stage = "categories";
  for (const category of categories) {
    const row = await prisma.category.upsert({
      where: { slug: category.slug },
      update: { name: category.name, isActive: true },
      create: { ...category, isActive: true },
    });
    categoryIds.set(category.slug, row.id);
  }

  stage = "fictional demonstration accounts";
  const donor = await createAccount("Nila Perera", "kitchen@foodloop.example.test",
    "DONOR", "Harvest Table (Demo)", "Community kitchen", "Colombo 05");
  const bakery = await createAccount("Arun Jayasinghe", "bakery@foodloop.example.test",
    "DONOR", "Morning Crust (Demo)", "Bakery", "Colombo 03");
  const receiver = await createAccount("Maya Fernando", "receiver@foodloop.example.test",
    "RECEIVER", "Neighbourhood Pantry (Demo)", "Community organization", "Colombo 05");
  const secondary = await createAccount("Ishan Silva", "community@foodloop.example.test",
    "RECEIVER", "Community Share (Demo)", "Community organization", "Colombo 03");

  const rice = await publish(donor, {
    title: "Vegetable rice lunch packs", category: "cooked-meals", quantity: 30,
    dietary: "VEGETARIAN", description: "Individual rice boxes with vegetable curry and dhal.",
    allergens: "Illustrative ingredients: lentils, coconut; may contain mustard.",
    area: "Colombo 05", hours: 18,
  });
  await publish(donor, {
    title: "Seasonal fruit boxes", category: "fruits-and-vegetables", quantity: 18,
    dietary: "VEGAN", description: "Mixed mangoes, bananas and pineapple in portioned boxes.",
    allergens: "Illustrative ingredients: fresh fruit.", area: "Colombo 05", hours: 24,
  });
  await publish(donor, {
    title: "Sealed pantry food packs", category: "packaged-food", quantity: 24,
    dietary: "OTHER", description: "Assorted sealed dry staples in individual packs.",
    allergens: "Illustrative packaging: ingredient and allergen labels vary.",
    area: "Colombo 05", hours: 48,
  });
  const bread = await publish(bakery, {
    title: "Fresh bakery bread assortment", category: "bakery-items", quantity: 20,
    dietary: "VEGETARIAN", description: "Assorted bread rolls and sliced loaves.",
    allergens: "Illustrative ingredients: wheat, milk; may contain sesame.",
    area: "Colombo 03", hours: 24,
  });
  await publish(bakery, {
    title: "Vegetable sandwich packs", category: "cooked-meals", quantity: 16,
    dietary: "VEGETARIAN", description: "Individually packed vegetable sandwiches.",
    allergens: "Illustrative ingredients: wheat, milk, mustard.",
    area: "Colombo 03", hours: 18,
  });
  await publish(bakery, {
    title: "Assorted bakery pastries", category: "bakery-items", quantity: 15,
    dietary: "VEGETARIAN", description: "A selection of individually portioned bakery pastries.",
    allergens: "Illustrative ingredients: wheat, milk, eggs; may contain nuts.",
    area: "Colombo 03", hours: 24,
  });
  const completed = await publish(donor, {
    title: "Community kitchen meal boxes", category: "cooked-meals", quantity: 12,
    dietary: "VEGETARIAN", description: "Rice and vegetable meal boxes.",
    allergens: "Illustrative ingredients: lentils, coconut.",
    area: "Colombo 05", hours: 3,
  });

  await reserve(receiver, rice, 8);
  await reserve(secondary, rice, 6);
  await reserve(receiver, bread, 4);

  const collectedClaim = await reserve(receiver, completed, 12);
  await collect(donor, receiver, collectedClaim);

  const cancelledClaim = await reserve(secondary, bread, 2);
  stage = "reservation cancellation";
  await mutation(secondary, `/claims/${cancelledClaim}/cancel`).send({}).expect(200);

  stage = "notification processing";
  let notificationErrors = 0;
  const worker = createNotificationWorker({
    batchSize: 100,
    onError: () => { notificationErrors++; },
    onResult: (result) => { notificationErrors += result.failed; },
  });
  worker.start();
  await worker.stop();
  assert.equal(notificationErrors, 0);

  const firstNotification = await prisma.notification.findFirst({
    where: { userId: receiver.id },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  assert.ok(firstNotification);
  await mutation(receiver, `/notifications/${firstNotification.id}/read`, "patch").send({}).expect(200);

  stage = "demo data consistency";
  const listings = await prisma.foodListing.findMany({
    select: { title: true, totalQuantity: true, availableQuantity: true, reservedQuantity: true,
      collectedQuantity: true, unavailableQuantity: true, status: true },
  });
  assert.equal(listings.length, 7);
  assert.equal(listings.filter((listing) => listing.status === "ACTIVE").length, 6);
  for (const listing of listings) {
    assert.equal(listing.totalQuantity,
      listing.availableQuantity + listing.reservedQuantity +
      listing.collectedQuantity + listing.unavailableQuantity);
  }
  assert.equal(await prisma.claim.count({ where: { status: "RESERVED" } }), 3);
  assert.equal(await prisma.claim.count({ where: { status: "COLLECTED" } }), 1);
  assert.equal(await prisma.claim.count({ where: { status: "CANCELLED" } }), 1);
  assert.equal(await prisma.collection.count(), 1);
  for (const account of [donor, receiver]) {
    const impact = await get(account, "/impact/me").expect(200);
    assert.equal(impact.body.data.lifetime.portions, 12);
  }
  const unread = await get(receiver, "/notifications/unread-count").expect(200);
  assert.ok(unread.body.data.unreadCount > 0);

  // Revoke only the temporary sessions created by this fresh seed.
  const revoked = await prisma.session.updateMany({
    where: { userId: { in: [donor.id, bakery.id, receiver.id, secondary.id] }, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  assert.equal(revoked.count, 4);

  console.log("PASS: 5 categories, 4 fictional accounts, 6 active listings, 1 completed listing.");
  console.log("PASS: 3 reservations, 1 verified collection, 1 cancelled reservation.");
  console.log("PASS: Inventory balances, notifications and 12 collected portions verified through the API.");
  console.table(listings);
  console.log("Local demonstration accounts:");
  for (const account of [donor, bakery, receiver, secondary]) console.log(account.email);
  console.log("Password is in the local demo.env file. Do not share that file.");
}

try {
  await main();
} catch {
  // Do not expose request bodies, tokens, passwords or database connection URLs.
  console.error(`Demo seed stopped at: ${stage}. No automatic reset was performed.`);
  process.exitCode = 1;
} finally {
  await disconnectDatabase();
}
