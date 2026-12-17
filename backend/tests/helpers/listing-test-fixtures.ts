import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import request from "supertest";

import "./auth-test-environment.js";

const { default: app } = await import(
  "../../src/app.js"
);

const {
  prisma,
  connectDatabase,
  disconnectDatabase,
} = await import(
  "../../src/database/prisma.js"
);

const { authConfig } = await import(
  "../../src/config/auth.js"
);

const { hashPassword } = await import(
  "../../src/modules/auth/password.service.js"
);

const { createSession } = await import(
  "../../src/modules/auth/session.service.js"
);

export { prisma };

export const api = request(app);

export const API_ROOT = "/api/v1";

export const origin = authConfig.allowedOrigins[0]!;

export type TestRole = "DONOR" | "RECEIVER";

export type TestAccount = {
  id: string;
  email: string;
  role: TestRole;
  cookie: string;
  csrfToken: string;
};

export function createListingFixtures() {
  const runId = randomUUID();

  const userIds: string[] = [];
  const categoryIds: string[] = [];

  let databaseVerified = false;

  async function connect(): Promise<void> {
    await connectDatabase();

    const identity = await prisma.$queryRaw<
      Array<{
        databaseName: string;
        databaseUser: string;
        timezone: string;
      }>
    >`
      SELECT
        DATABASE() AS databaseName,
        CURRENT_USER() AS databaseUser,
        @@session.time_zone AS timezone
    `;

    assert.equal(
      identity[0]?.databaseName,
      "foodloop_test",
    );

    assert.equal(
      identity[0]?.databaseUser,
      "foodloop_tester@127.0.0.1",
    );

    assert.equal(
      identity[0]?.timezone,
      "+00:00",
    );

    databaseVerified = true;
  }

  function requireVerifiedDatabase(): void {
    assert.equal(
      databaseVerified,
      true,
      "Test database identity must be verified before writes.",
    );
  }

  async function createAccount(
    role: TestRole,
  ): Promise<TestAccount> {
    requireVerifiedDatabase();

    const email =
      `m2-${role.toLowerCase()}-${randomUUID()}@example.test`;

    const passwordHash = await hashPassword(
      "FoodLoop-M2-Fixture-Only-2026!",
    );

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        role,
        accountStatus: "ACTIVE",
        profile: {
          create: {
            displayName: `M2 Test ${role}`,
            organizationName:
              role === "DONOR"
                ? "M2 Simulated Restaurant"
                : null,
            preferredLocation: "Colombo",
          },
        },
      },
    });

    userIds.push(user.id);

    const session = await createSession(user.id);

    const cookie =
      `${authConfig.sessionCookieName}=${session.token}`;

    const response = await api
      .get(`${API_ROOT}/auth/csrf-token`)
      .set("Cookie", cookie)
      .expect(200);

    const csrfToken =
      response.body.data.csrfToken as string;

    assert.match(csrfToken, /^[a-f0-9]{64}$/);

    return {
      id: user.id,
      email,
      role,
      cookie,
      csrfToken,
    };
  }

  async function createCategory(
    isActive = true,
  ) {
    requireVerifiedDatabase();

    const suffix = randomUUID();

    const category = await prisma.category.create({
      data: {
        name: `M2 ${suffix}`,
        slug: `m2-${suffix}`,
        isActive,
      },
    });

    categoryIds.push(category.id);

    return category;
  }

  function listingPayload(categoryId: string) {
    return {
      title: `M2 simulated rice ${runId}`,
      description: "Fictional food listing for integration tests.",
      categoryId,
      dietaryType: "VEGETARIAN",
      allergenInformation: "Contains soy.",
      storageInformation: "Simulated storage information.",
      handlingInstructions: "Simulated handling information.",
      totalQuantity: 40,
      publicLocation: "Colombo",
      pickupAddress: "Private simulated pickup address",
      pickupInstructions: "Private simulated instructions",
      pickupDeadline: new Date(
        Date.now() + 3600000,
      ).toISOString(),
    };
  }

  function get(
    account: TestAccount,
    path: string,
  ) {
    return api
      .get(`${API_ROOT}${path}`)
      .set("Cookie", account.cookie);
  }

  function post(
    account: TestAccount,
    path: string,
    key = randomUUID(),
  ) {
    return api
      .post(`${API_ROOT}${path}`)
      .set("Origin", origin)
      .set("Cookie", account.cookie)
      .set("X-CSRF-Token", account.csrfToken)
      .set("Idempotency-Key", key)
      .set("Content-Type", "application/json");
  }

  function patch(
    account: TestAccount,
    path: string,
    key = randomUUID(),
  ) {
    return api
      .patch(`${API_ROOT}${path}`)
      .set("Origin", origin)
      .set("Cookie", account.cookie)
      .set("X-CSRF-Token", account.csrfToken)
      .set("Idempotency-Key", key)
      .set("Content-Type", "application/json");
  }

  async function publish(
    donor: TestAccount,
    categoryId: string,
    overrides: Record<string, unknown> = {},
  ) {
    requireVerifiedDatabase();

    const response = await post(
      donor,
      "/listings",
    )
      .send({
        ...listingPayload(categoryId),
        ...overrides,
      })
      .expect(201);

    assert.equal(response.body.success, true);
    assert.equal(typeof response.body.data.id, "string");

    return response.body.data;
  }

  async function cleanup(): Promise<void> {
    try {
      if (!databaseVerified) {
        return;
      }

      await prisma.$transaction(async (tx) => {
        const listings = await tx.foodListing.findMany({
          where: {
            donorId: { in: userIds },
          },
          select: { id: true },
        });

        const listingIds =
          listings.map((listing) => listing.id);

        const claims = await tx.claim.findMany({
          where: {
            OR: [
              { listingId: { in: listingIds } },
              { receiverId: { in: userIds } },
            ],
          },
          select: { id: true },
        });

        const claimIds =
          claims.map((claim) => claim.id);

        await tx.collection.deleteMany({
          where: {
            claimId: { in: claimIds },
          },
        });

        await tx.pickupVerification.deleteMany({
          where: {
            claimId: { in: claimIds },
          },
        });

        await tx.claim.deleteMany({
          where: {
            id: { in: claimIds },
          },
        });

        await tx.foodListingImage.deleteMany({
          where: {
            listingId: { in: listingIds },
          },
        });

        await tx.auditLog.deleteMany({
          where: {
            actorId: { in: userIds },
          },
        });

        await tx.idempotencyKey.deleteMany({
          where: {
            userId: { in: userIds },
          },
        });

        await tx.foodListing.deleteMany({
          where: {
            id: { in: listingIds },
          },
        });

        await tx.notification.deleteMany({
          where: {
            userId: { in: userIds },
          },
        });

        await tx.accountToken.deleteMany({
          where: {
            userId: { in: userIds },
          },
        });

        await tx.session.deleteMany({
          where: {
            userId: { in: userIds },
          },
        });

        await tx.userProfile.deleteMany({
          where: {
            userId: { in: userIds },
          },
        });

        await tx.user.deleteMany({
          where: {
            id: { in: userIds },
          },
        });

        await tx.category.deleteMany({
          where: {
            id: { in: categoryIds },
          },
        });
      });

      assert.equal(
        await prisma.user.count({
          where: {
            id: { in: userIds },
          },
        }),
        0,
      );

      assert.equal(
        await prisma.category.count({
          where: {
            id: { in: categoryIds },
          },
        }),
        0,
      );
    } finally {
      databaseVerified = false;

      await disconnectDatabase();
    }
  }

  return {
    runId,
    connect,
    createAccount,
    createCategory,
    listingPayload,
    get,
    post,
    patch,
    publish,
    cleanup,
  };
}
