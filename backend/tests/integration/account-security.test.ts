import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { before, after, test } from "node:test";

import {
  api,
  API_ROOT,
  origin,
  prisma,
  createListingFixtures,
} from "../helpers/listing-test-fixtures.js";

const {
  memoryEmailTransport,
  emailConfig,
} = await import(
  "../../src/modules/email/email.service.js"
);

const {
  issueAccountToken,
  consumeAccountToken,
} = await import(
  "../../src/modules/auth/account-token.repository.js"
);

const {
  hashAccountToken,
} = await import(
  "../../src/modules/auth/account-token.service.js"
);

const {
  verifyPassword,
} = await import(
  "../../src/modules/auth/password.service.js"
);

const {
  createEmailPayloadCipher,
} = await import(
  "../../src/modules/email/email-payload.crypto.js"
);

const {
  processAccountEmailBatch,
} = await import(
  "../../src/modules/email/email.worker.js"
);

const queueCipher = createEmailPayloadCipher(
  randomBytes(32).toString("hex"),
);

const queueTestAccountIds: string[] = [];
const queueTestEmails: string[] = [];
const queueTestJobIds: string[] = [];

let queueDatabaseVerified = false;

const fixtures = createListingFixtures();

const originalPassword =
  "FoodLoop-M2-Fixture-Only-2026!";

const newPassword =
  "FoodLoop-Security-New-Test-2026!";

const authRoot = `${API_ROOT}/auth`;

function publicPost(path: string) {
  return api
    .post(`${authRoot}${path}`)
    .set("Origin", origin)
    .set("Content-Type", "application/json");
}

async function account() {
  const created = await fixtures.createAccount("RECEIVER");

  queueTestAccountIds.push(created.id);
  queueTestEmails.push(created.email);

  return created;
}

async function storedAccount(userId: string) {
  return prisma.user.findUniqueOrThrow({
    where: { id: userId },
  });
}

async function tokenFor(
  userId: string,
  purpose: "EMAIL_VERIFICATION" | "PASSWORD_RESET",
) {
  const issued = await issueAccountToken(
    userId,
    purpose,
  );

  assert.ok(issued);

  return issued;
}

before(async () => {
  await fixtures.connect();

  const rows = await prisma.$queryRaw<
    Array<{ databaseName: string }>
  >`SELECT DATABASE() AS databaseName`;

  assert.equal(
    rows[0]?.databaseName,
    "foodloop_test",
  );

  queueDatabaseVerified = true;

  assert.equal(emailConfig.mode, "memory");

  memoryEmailTransport.clear();
});

after(async () => {
  memoryEmailTransport.clear();

  try {
    if (queueDatabaseVerified) {
      await prisma.accountEmailJob.deleteMany({
        where: {
          OR: [
            {
              id: {
                in: queueTestJobIds,
              },
            },
            {
              userId: {
                in: queueTestAccountIds,
              },
            },
            {
              recipientEmail: {
                in: queueTestEmails,
              },
            },
          ],
        },
      });
    }
  } finally {
    await fixtures.cleanup();
  }
});

test("SEC-I001: recovery response hides account existence", async () => {
  const user = await account();

  memoryEmailTransport.clear();

  const unknownEmail =
    `${randomUUID()}@example.test`;

  queueTestEmails.push(unknownEmail);

  const existing = await publicPost("/forgot-password")
    .send({ email: user.email })
    .expect(200);

  const unknown = await publicPost("/forgot-password")
    .send({ email: unknownEmail })
    .expect(200);

  assert.deepEqual(existing.body, unknown.body);

  assert.equal(
    existing.headers["cache-control"],
    "no-store",
  );

  assert.equal(
    memoryEmailTransport.messages.length,
    0,
  );

  const jobs = await prisma.accountEmailJob.findMany({
    where: {
      kind: "PASSWORD_RECOVERY",
      recipientEmail: {
        in: [user.email, unknownEmail],
      },
    },
  });

  queueTestJobIds.push(
    ...jobs.map((job) => job.id),
  );

  assert.equal(jobs.length, 2);

  for (const job of jobs) {
    assert.equal(job.status, "PENDING");
    assert.equal(job.userId, null);
    assert.equal(job.accountTokenId, null);
    assert.equal(job.payloadCiphertext, null);
  }

  assert.equal(
    await prisma.accountToken.count({
      where: {
        userId: user.id,
        purpose: "PASSWORD_RESET",
      },
    }),
    0,
  );

  const processed = await processAccountEmailBatch({
    cipher: queueCipher,
    transport: memoryEmailTransport,
    publicOrigin: emailConfig.publicOrigin,
    batchSize: 10,
  });

  assert.equal(processed.delivered, 1);
  assert.equal(processed.discarded, 1);

  assert.equal(
    memoryEmailTransport.messages.length,
    1,
  );

  assert.equal(
    memoryEmailTransport.messages[0]?.to,
    user.email,
  );
});

test("SEC-I002: recovery stores token digest only", async () => {
  const user = await account();

  const issued = await tokenFor(
    user.id,
    "PASSWORD_RESET",
  );

  const stored =
    await prisma.accountToken.findUniqueOrThrow({
      where: { id: issued.id },
    });

  assert.equal(
    stored.tokenHash,
    hashAccountToken(issued.token),
  );

  assert.notEqual(
    stored.tokenHash,
    issued.token,
  );

  assert.equal(
    stored.purpose,
    "PASSWORD_RESET",
  );

  assert.equal(stored.consumedAt, null);
  assert.equal(stored.invalidatedAt, null);
});

test("SEC-I003: verifies the intended email account", async () => {
  const user = await account();
  const other = await account();

  const issued = await tokenFor(
    user.id,
    "EMAIL_VERIFICATION",
  );

  const response = await publicPost("/verify-email")
    .send({ token: issued.token })
    .expect(200);

  assert.equal(
    response.body.data.emailVerified,
    true,
  );

  assert.ok(
    (await storedAccount(user.id)).emailVerifiedAt,
  );

  assert.equal(
    (await storedAccount(other.id)).emailVerifiedAt,
    null,
  );

  const stored =
    await prisma.accountToken.findUniqueOrThrow({
      where: { id: issued.id },
    });

  assert.ok(stored.consumedAt);

  const current = await fixtures.get(
    user,
    "/auth/me",
  ).expect(200);

  assert.equal(
    typeof current.body.data.emailVerifiedAt,
    "string",
  );
});

test("SEC-I004: consumed verification token cannot be reused", async () => {
  const user = await account();

  const issued = await tokenFor(
    user.id,
    "EMAIL_VERIFICATION",
  );

  await publicPost("/verify-email")
    .send({ token: issued.token })
    .expect(200);

  await publicPost("/verify-email")
    .send({ token: issued.token })
    .expect(400);
});

test("SEC-I005: expired verification token is rejected", async () => {
  const user = await account();

  const issued = await tokenFor(
    user.id,
    "EMAIL_VERIFICATION",
  );

  await prisma.accountToken.update({
    where: { id: issued.id },
    data: {
      expiresAt: new Date(Date.now() - 1000),
    },
  });

  await publicPost("/verify-email")
    .send({ token: issued.token })
    .expect(400);

  assert.equal(
    (await storedAccount(user.id)).emailVerifiedAt,
    null,
  );
});

test("SEC-I006: token purposes cannot be exchanged", async () => {
  const user = await account();

  const issued = await tokenFor(
    user.id,
    "PASSWORD_RESET",
  );

  await publicPost("/verify-email")
    .send({ token: issued.token })
    .expect(400);

  const stored =
    await prisma.accountToken.findUniqueOrThrow({
      where: { id: issued.id },
    });

  assert.equal(stored.consumedAt, null);
});

test("SEC-I007: password reset updates the password securely", async () => {
  const user = await account();

  const issued = await tokenFor(
    user.id,
    "PASSWORD_RESET",
  );

  const response = await publicPost("/reset-password")
    .send({
      token: issued.token,
      newPassword,
    })
    .expect(200);

  assert.deepEqual(response.body.data, {
    passwordUpdated: true,
    requiresLogin: true,
  });

  const stored = await storedAccount(user.id);

  assert.equal(
    await verifyPassword(
      newPassword,
      stored.passwordHash,
    ),
    true,
  );

  assert.equal(
    await verifyPassword(
      originalPassword,
      stored.passwordHash,
    ),
    false,
  );

  await fixtures.get(
    user,
    "/auth/me",
  ).expect(401);

  const consumed =
    await prisma.accountToken.findUniqueOrThrow({
      where: { id: issued.id },
    });

  assert.ok(consumed.consumedAt);

  const notice = await prisma.accountEmailJob.findFirst({
    where: {
      kind: "PASSWORD_CHANGED",
      userId: user.id,
      recipientEmail: user.email,
    },
  });

  assert.ok(notice);
  assert.equal(notice.status, "PENDING");
  assert.equal(notice.accountTokenId, null);
  assert.equal(notice.payloadCiphertext, null);
});

test("SEC-I008: password reset revokes every existing session", async () => {
  const user = await account();

  const { createSession } = await import(
    "../../src/modules/auth/session.service.js"
  );

  await createSession(user.id);
  await createSession(user.id);

  assert.equal(
    await prisma.session.count({
      where: {
        userId: user.id,
        revokedAt: null,
      },
    }),
    3,
  );

  const issued = await tokenFor(
    user.id,
    "PASSWORD_RESET",
  );

  await publicPost("/reset-password")
    .send({
      token: issued.token,
      newPassword,
    })
    .expect(200);

  assert.equal(
    await prisma.session.count({
      where: {
        userId: user.id,
        revokedAt: null,
      },
    }),
    0,
  );
});

test("SEC-I009: reset token cannot be reused", async () => {
  const user = await account();

  const issued = await tokenFor(
    user.id,
    "PASSWORD_RESET",
  );

  await publicPost("/reset-password")
    .send({
      token: issued.token,
      newPassword,
    })
    .expect(200);

  await publicPost("/reset-password")
    .send({
      token: issued.token,
      newPassword: "Another-Test-Password-2026!",
    })
    .expect(400);

  assert.equal(
    await verifyPassword(
      newPassword,
      (await storedAccount(user.id)).passwordHash,
    ),
    true,
  );
});

test("SEC-I010: incorrect current password changes nothing", async () => {
  const user = await account();

  const previous = await storedAccount(user.id);

  await fixtures.post(
    user,
    "/auth/change-password",
  ).send({
    currentPassword: "Incorrect-Test-Password!",
    newPassword,
  }).expect(401);

  assert.equal(
    (await storedAccount(user.id)).passwordHash,
    previous.passwordHash,
  );

  await fixtures.get(
    user,
    "/auth/me",
  ).expect(200);
});

test("SEC-I011: authenticated password change revokes sessions", async () => {
  const user = await account();

  const reset = await tokenFor(
    user.id,
    "PASSWORD_RESET",
  );

  const response = await fixtures.post(
    user,
    "/auth/change-password",
  ).send({
    currentPassword: originalPassword,
    newPassword,
  }).expect(200);

  assert.equal(
    response.body.data.requiresLogin,
    true,
  );

  assert.equal(
    await verifyPassword(
      newPassword,
      (await storedAccount(user.id)).passwordHash,
    ),
    true,
  );

  await fixtures.get(
    user,
    "/auth/me",
  ).expect(401);

  const stored =
    await prisma.accountToken.findUniqueOrThrow({
      where: { id: reset.id },
    });

  assert.ok(stored.invalidatedAt);

  assert.equal(
    await prisma.accountEmailJob.count({
      where: {
        kind: "PASSWORD_CHANGED",
        userId: user.id,
        recipientEmail: user.email,
        status: "PENDING",
      },
    }),
    1,
  );
});

test("SEC-I012: password change requires authentication", async () => {
  await publicPost("/change-password")
    .send({
      currentPassword: originalPassword,
      newPassword,
    })
    .expect(401);
});

test("SEC-I013: password change requires CSRF protection", async () => {
  const user = await account();

  await publicPost("/change-password")
    .set("Cookie", user.cookie)
    .send({
      currentPassword: originalPassword,
      newPassword,
    })
    .expect(403);

  assert.equal(
    await verifyPassword(
      originalPassword,
      (await storedAccount(user.id)).passwordHash,
    ),
    true,
  );
});

test("SEC-I014: concurrent token consumption succeeds only once", async () => {
  const user = await account();

  const issued = await tokenFor(
    user.id,
    "EMAIL_VERIFICATION",
  );

  let successfulOperations = 0;

  const consume = () => consumeAccountToken(
    issued.token,
    "EMAIL_VERIFICATION",
    async () => {
      successfulOperations += 1;
      return true;
    },
  );

  const results = await Promise.allSettled([
    consume(),
    consume(),
  ]);

  assert.equal(
    results.filter(
      (result) => result.status === "fulfilled",
    ).length,
    1,
  );

  assert.equal(successfulOperations, 1);
});

test("SEC-I015: failed transaction rolls back token consumption", async () => {
  const user = await account();

  const issued = await tokenFor(
    user.id,
    "PASSWORD_RESET",
  );

  await assert.rejects(
    consumeAccountToken(
      issued.token,
      "PASSWORD_RESET",
      async (tx) => {
        await tx.user.update({
          where: { id: user.id },
          data: {
            emailVerifiedAt: new Date(),
          },
        });

        throw new Error("Simulated rollback");
      },
    ),
    /Simulated rollback/,
  );

  const stored =
    await prisma.accountToken.findUniqueOrThrow({
      where: { id: issued.id },
    });

  assert.equal(stored.consumedAt, null);

  assert.equal(
    (await storedAccount(user.id)).emailVerifiedAt,
    null,
  );
});

test("SEC-I016: repeated token issuance respects cooldown", async () => {
  const user = await account();

  const issued = await tokenFor(
    user.id,
    "PASSWORD_RESET",
  );

  const repeated = await issueAccountToken(
    user.id,
    "PASSWORD_RESET",
  );

  assert.equal(repeated, null);

  const stored =
    await prisma.accountToken.findUniqueOrThrow({
      where: { id: issued.id },
    });

  assert.equal(stored.invalidatedAt, null);

  assert.equal(
    await prisma.accountToken.count({
      where: {
        userId: user.id,
        purpose: "PASSWORD_RESET",
      },
    }),
    1,
  );
});

test("SEC-Q005: resend verification creates a pending email job", async () => {
  const user = await account();

  memoryEmailTransport.clear();

  await fixtures.post(
    user,
    "/auth/resend-verification",
  ).send({}).expect(200);

  assert.equal(
    memoryEmailTransport.messages.length,
    0,
  );

  const job =
    await prisma.accountEmailJob.findFirst({
      where: {
        kind: "EMAIL_VERIFICATION",
        userId: user.id,
        recipientEmail: user.email,
      },
    });

  assert.ok(job);
  assert.equal(job.status, "PENDING");
  assert.equal(job.accountTokenId, null);
  assert.equal(job.payloadCiphertext, null);
});
