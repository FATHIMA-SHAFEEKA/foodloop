import { isMariaDbCheckConstraintError } from "../helpers/mariadb-constraint-error.js";


import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { before, after, test } from "node:test";

import {
  testPrisma,
  connectTestDatabase,
  disconnectTestDatabase,
} from "../helpers/test-database.js";

import {
  createUserFixture,
  createCategoryFixture,
  createListingFixture,
  createClaimFixture,
} from "../fixtures/database.fixtures.js";

import type { Prisma } from "../../src/generated/prisma/client.js";

class RollbackTestTransaction extends Error {}

async function isolatedTest(
  operation: (tx: Prisma.TransactionClient) => Promise<void>,
): Promise<void> {
  try {
    await testPrisma.$transaction(
      async (tx) => {
        await operation(tx);

        throw new RollbackTestTransaction();
      },
      {
        timeout: 15000,
      },
    );
  } catch (error) {
    if (!(error instanceof RollbackTestTransaction)) {
      throw error;
    }
  }
}

async function createListingContext(
  tx: Prisma.TransactionClient,
) {
  const donor = await tx.user.create({
    data: createUserFixture("DONOR"),
  });

  const receiver = await tx.user.create({
    data: createUserFixture("RECEIVER"),
  });

  const category = await tx.category.create({
    data: createCategoryFixture(),
  });

  const listingData = createListingFixture(
    donor.id,
    category.id,
  );

  return {
    donor,
    receiver,
    category,
    listingData,
  };
}

function hasPrismaCode(
  error: unknown,
  code: string,
): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}

function isOriginalConstraintError(error: unknown): boolean {
  if (hasPrismaCode(error, "P2004")) {
    return true;
  }

  const message =
    error instanceof Error ? error.message : String(error);

  return /check constraint|out of range|3819|1264/i.test(
    message,
  );
}

before(async () => {
  await connectTestDatabase();
});

after(async () => {
  await disconnectTestDatabase();
});

test("DB-001: Valid user creation", async () => {
  await isolatedTest(async (tx) => {
    const fixture = createUserFixture("DONOR");

    const user = await tx.user.create({
      data: fixture,
    });

    assert.ok(user.id);
    assert.equal(user.email, fixture.email);
    assert.equal(user.role, "DONOR");
  });
});

test("DB-002: Duplicate email rejection", async () => {
  await isolatedTest(async (tx) => {
    const fixture = createUserFixture("DONOR");

    await tx.user.create({ data: fixture });

    await assert.rejects(
      () => tx.user.create({ data: fixture }),
      (error: unknown) => hasPrismaCode(error, "P2002"),
    );
  });
});

test("DB-003: Duplicate profile rejection", async () => {
  await isolatedTest(async (tx) => {
    const user = await tx.user.create({
      data: createUserFixture("DONOR"),
    });

    const profile = {
      userId: user.id,
      displayName: "Test user",
    };

    await tx.userProfile.create({
      data: profile,
    });

    await assert.rejects(
      () => tx.userProfile.create({ data: profile }),
      (error: unknown) => hasPrismaCode(error, "P2002"),
    );
  });
});

test("DB-004: Invalid foreign key rejection", async () => {
  await isolatedTest(async (tx) => {
    await assert.rejects(
      () =>
        tx.userProfile.create({
          data: {
            userId: randomUUID(),
            displayName: "Invalid profile",
          },
        }),
      (error: unknown) => hasPrismaCode(error, "P2003"),
    );
  });
});

test("DB-005: Valid listing creation", async () => {
  await isolatedTest(async (tx) => {
    const context = await createListingContext(tx);

    const listing = await tx.foodListing.create({
      data: context.listingData,
    });

    assert.equal(listing.totalQuantity, 10);
    assert.equal(listing.availableQuantity, 10);
    assert.equal(listing.status, "ACTIVE");
  });
});

test("DB-006: Zero listing quantity rejection", async () => {
  await isolatedTest(async (tx) => {
    const context = await createListingContext(tx);

    await assert.rejects(
      () =>
        tx.foodListing.create({
          data: {
            ...context.listingData,
            totalQuantity: 0,
            availableQuantity: 0,
          },
        }),
      isConstraintError,
    );
  });
});

test("DB-007: Negative inventory rejection", async () => {
  await isolatedTest(async (tx) => {
    const context = await createListingContext(tx);

    const listing = await tx.foodListing.create({
      data: context.listingData,
    });

    await assert.rejects(
      () => tx.$executeRaw`
        UPDATE food_listings
        SET available_quantity = -1
        WHERE id = ${listing.id}
      `,
      isConstraintError,
    );
  });
});

test("DB-008: Invalid inventory balance rejection", async () => {
  await isolatedTest(async (tx) => {
    const context = await createListingContext(tx);

    await assert.rejects(
      () =>
        tx.foodListing.create({
          data: {
            ...context.listingData,
            availableQuantity: 8,
          },
        }),
      isConstraintError,
    );
  });
});

test("DB-009: Invalid terminal inventory rejection", async () => {
  await isolatedTest(async (tx) => {
    const context = await createListingContext(tx);

    await assert.rejects(
      () =>
        tx.foodListing.create({
          data: {
            ...context.listingData,
            status: "CANCELLED",
          },
        }),
      isConstraintError,
    );
  });
});

test("DB-010: Invalid completed listing rejection", async () => {
  await isolatedTest(async (tx) => {
    const context = await createListingContext(tx);

    await assert.rejects(
      () =>
        tx.foodListing.create({
          data: {
            ...context.listingData,
            status: "COMPLETED",
            availableQuantity: 0,
            collectedQuantity: 8,
            unavailableQuantity: 2,
          },
        }),
      isConstraintError,
    );
  });
});

test("DB-011: Invalid active inventory rejection", async () => {
  await isolatedTest(async (tx) => {
    const context = await createListingContext(tx);

    await assert.rejects(
      () =>
        tx.foodListing.create({
          data: {
            ...context.listingData,
            availableQuantity: 8,
            unavailableQuantity: 2,
          },
        }),
      isConstraintError,
    );
  });
});

test("DB-012: Invalid coordinates rejection", async () => {
  await isolatedTest(async (tx) => {
    const context = await createListingContext(tx);

    await assert.rejects(
      () =>
        tx.foodListing.create({
          data: {
            ...context.listingData,
            latitude: 91,
            longitude: 80,
          },
        }),
      isConstraintError,
    );
  });
});

test("DB-013: Invalid pickup deadline rejection", async () => {
  await isolatedTest(async (tx) => {
    const context = await createListingContext(tx);

    await assert.rejects(
      () =>
        tx.foodListing.create({
          data: {
            ...context.listingData,
            pickupDeadline: new Date(
              Date.now() - 60000,
            ),
          },
        }),
      isConstraintError,
    );
  });
});

test("DB-014: Zero claim quantity rejection", async () => {
  await isolatedTest(async (tx) => {
    const context = await createListingContext(tx);

    const listing = await tx.foodListing.create({
      data: context.listingData,
    });

    await assert.rejects(
      () =>
        tx.claim.create({
          data: {
            ...createClaimFixture(
              listing.id,
              context.receiver.id,
            ),
            quantity: 0,
          },
        }),
      isConstraintError,
    );
  });
});

test("DB-015: Generated active marker verification", async () => {
  await isolatedTest(async (tx) => {
    const context = await createListingContext(tx);

    const listing = await tx.foodListing.create({
      data: context.listingData,
    });

    const claim = await tx.claim.create({
      data: createClaimFixture(
        listing.id,
        context.receiver.id,
      ),
    });

    assert.equal(claim.activeMarker, 1);

    const cancelled = await tx.claim.update({
      where: { id: claim.id },
      data: {
        status: "CANCELLED",
        cancelledAt: new Date(),
      },
    });

    assert.equal(cancelled.activeMarker, null);
  });
});

test("DB-016: Duplicate active reservation rejection", async () => {
  await isolatedTest(async (tx) => {
    const context = await createListingContext(tx);

    const listing = await tx.foodListing.create({
      data: context.listingData,
    });

    const fixture = createClaimFixture(
      listing.id,
      context.receiver.id,
    );

    await tx.claim.create({ data: fixture });

    await assert.rejects(
      () => tx.claim.create({ data: fixture }),
      (error: unknown) => hasPrismaCode(error, "P2002"),
    );
  });
});

test("DB-017: New reservation after cancellation", async () => {
  await isolatedTest(async (tx) => {
    const context = await createListingContext(tx);

    const listing = await tx.foodListing.create({
      data: context.listingData,
    });

    const fixture = createClaimFixture(
      listing.id,
      context.receiver.id,
    );

    const firstClaim = await tx.claim.create({
      data: fixture,
    });

    await tx.claim.update({
      where: { id: firstClaim.id },
      data: {
        status: "CANCELLED",
        cancelledAt: new Date(),
      },
    });

    const secondClaim = await tx.claim.create({
      data: fixture,
    });

    assert.notEqual(firstClaim.id, secondClaim.id);
    assert.equal(secondClaim.activeMarker, 1);
  });
});

test("DB-018: Duplicate collection rejection", async () => {
  await isolatedTest(async (tx) => {
    const context = await createListingContext(tx);

    const listing = await tx.foodListing.create({
      data: context.listingData,
    });

    const claim = await tx.claim.create({
      data: createClaimFixture(
        listing.id,
        context.receiver.id,
      ),
    });

    const collection = {
      claimId: claim.id,
      confirmedBy: context.donor.id,
      quantity: 2,
    };

    await tx.collection.create({
      data: collection,
    });

    await assert.rejects(
      () => tx.collection.create({ data: collection }),
      (error: unknown) => hasPrismaCode(error, "P2002"),
    );
  });
});

test("DB-019: Zero collection quantity rejection", async () => {
  await isolatedTest(async (tx) => {
    const context = await createListingContext(tx);

    const listing = await tx.foodListing.create({
      data: context.listingData,
    });

    const claim = await tx.claim.create({
      data: createClaimFixture(
        listing.id,
        context.receiver.id,
      ),
    });

    await assert.rejects(
      () =>
        tx.collection.create({
          data: {
            claimId: claim.id,
            confirmedBy: context.donor.id,
            quantity: 0,
          },
        }),
      isConstraintError,
    );
  });
});

test("DB-020: Duplicate idempotency key rejection", async () => {
  await isolatedTest(async (tx) => {
    const user = await tx.user.create({
      data: createUserFixture("RECEIVER"),
    });

    const fixture = {
      userId: user.id,
      requestKey: randomUUID(),
      operation: "CREATE_CLAIM",
      requestHash: "a".repeat(64),
      expiresAt: new Date(
        Date.now() + 24 * 60 * 60 * 1000,
      ),
    };

    await tx.idempotencyKey.create({
      data: fixture,
    });

    await assert.rejects(
      () => tx.idempotencyKey.create({ data: fixture }),
      (error: unknown) => hasPrismaCode(error, "P2002"),
    );
  });
});

test("DB-021: Transaction rollback", async () => {
  const fixture = createUserFixture("DONOR");

  await isolatedTest(async (tx) => {
    await tx.user.create({
      data: fixture,
    });
  });

  const user = await testPrisma.user.findUnique({
    where: {
      email: fixture.email,
    },
  });

  assert.equal(user, null);
});

test("DB-022: Test database isolation", async () => {
  const result = await testPrisma.$queryRaw<
    { databaseName: string; databaseUser: string }[]
  >`
    SELECT
      DATABASE() AS databaseName,
      CURRENT_USER() AS databaseUser
  `;

  assert.equal(
    result[0]?.databaseName,
    "foodloop_test",
  );

  assert.equal(
    result[0]?.databaseUser,
    "foodloop_tester@127.0.0.1",
  );
});

function isConstraintError(
  error: Parameters<typeof isOriginalConstraintError>[0],
): boolean {
  if (isOriginalConstraintError(error)) {
    return true;
  }

  return isMariaDbCheckConstraintError(error);
}
