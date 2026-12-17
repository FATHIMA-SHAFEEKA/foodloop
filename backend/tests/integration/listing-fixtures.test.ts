import assert from "node:assert/strict";
import { before, after, test } from "node:test";

import {
  createListingFixtures,
  prisma,
  type TestAccount,
} from "../helpers/listing-test-fixtures.js";

const fixtures = createListingFixtures();

let donor: TestAccount;
let receiver: TestAccount;
let categoryId: string;

before(async () => {
  await fixtures.connect();

  donor = await fixtures.createAccount("DONOR");
  receiver = await fixtures.createAccount("RECEIVER");

  const category = await fixtures.createCategory();

  categoryId = category.id;
});

after(async () => {
  await fixtures.cleanup();
});

test("M2-I001: integration fixtures use the isolated test database", async () => {
  const rows = await prisma.$queryRaw<
    Array<{ databaseName: string }>
  >`
    SELECT DATABASE() AS databaseName
  `;

  assert.equal(
    rows[0]?.databaseName,
    "foodloop_test",
  );
});

test("M2-I002: donor fixture has an authenticated donor session", async () => {
  const response = await fixtures
    .get(donor, "/auth/me")
    .expect(200);

  assert.equal(response.body.data.id, donor.id);
  assert.equal(response.body.data.role, "DONOR");
});

test("M2-I003: receiver fixture has an authenticated receiver session", async () => {
  const response = await fixtures
    .get(receiver, "/auth/me")
    .expect(200);

  assert.equal(response.body.data.id, receiver.id);
  assert.equal(response.body.data.role, "RECEIVER");
});

test("M2-I004: test category exists and is active", async () => {
  const category = await prisma.category.findUniqueOrThrow({
    where: { id: categoryId },
  });

  assert.equal(category.isActive, true);
});

test("M2-I005: fixture publication payload has valid inventory and deadline", () => {
  const payload = fixtures.listingPayload(categoryId);

  assert.equal(payload.categoryId, categoryId);
  assert.equal(payload.totalQuantity, 40);

  assert.ok(
    Date.parse(payload.pickupDeadline) > Date.now(),
  );
});
