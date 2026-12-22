import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { before, after, test } from "node:test";

import request from "supertest";
import argon2 from "argon2";

import "../helpers/auth-test-environment.js";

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

const api = request(app);

const endpoint = "/api/v1/auth/register";

const origin = authConfig.allowedOrigins[0]!;

const runId = randomUUID();

const receiverEmail =
  `receiver-${runId}@example.test`;

const donorEmail =
  `donor-${runId}@example.test`;

const invalidRoleEmail =
  `invalid-role-${runId}@example.test`;

const invalidOriginEmail =
  `invalid-origin-${runId}@example.test`;

const limitedEmail =
  `limited-${runId}@example.test`;

const testEmails = [
  receiverEmail,
  donorEmail,
  invalidRoleEmail,
  invalidOriginEmail,
  limitedEmail,
];

const password =
  "FoodLoop-Integration-Test-Only-2026!";

const receiverInput = {
  email: receiverEmail,
  password,
  displayName: "Integration Receiver",
  role: "RECEIVER",
};

const donorInput = {
  email: donorEmail,
  password,
  displayName: "Integration Donor",
  role: "DONOR",
  phone: "0000000000",
  organizationName: "Test Organization",
  organizationType: "Restaurant",
};

let databaseVerified = false;

let receiverId: string | undefined;
let donorId: string | undefined;

let donorResponse: unknown;

before(async () => {
  await connectDatabase();

  const rows = await prisma.$queryRaw<
    {
      databaseName: string;
      databaseUser: string;
      timezone: string;
    }[]
  >`
    SELECT
      DATABASE() AS databaseName,
      CURRENT_USER() AS databaseUser,
      @@session.time_zone AS timezone
  `;

  const identity = rows[0];

  assert.ok(identity);

  assert.equal(
    identity.databaseName,
    "foodloop_test",
  );

  assert.equal(
    identity.databaseUser,
    "foodloop_tester@127.0.0.1",
  );

  assert.equal(
    identity.timezone,
    "+00:00",
  );

  databaseVerified = true;
});

after(async () => {
  try {
    if (databaseVerified) {
      await prisma.accountEmailJob.deleteMany({
        where: {
          recipientEmail: {
            in: testEmails,
          },
        },
      });

      await prisma.user.deleteMany({
        where: {
          email: {
            in: testEmails,
          },
        },
      });

      const remaining =
        await prisma.user.count({
          where: {
            email: {
              in: testEmails,
            },
          },
        });

      assert.equal(remaining, 0);
    }
  } finally {
    await disconnectDatabase();
  }
});

test("AUTH-I003: registers a valid receiver", async () => {
  const response = await api
    .post(endpoint)
    .set("Origin", origin)
    .send(receiverInput)
    .expect(201);

  assert.equal(response.body.success, true);

  const account = response.body.data;

  assert.equal(account.email, receiverEmail);
  assert.equal(account.role, "RECEIVER");

  assert.equal(
    account.profile.displayName,
    receiverInput.displayName,
  );

  assert.equal(typeof account.id, "string");

  assert.equal(
    response.headers["cache-control"],
    "no-store",
  );

  assert.equal(
    response.headers["set-cookie"],
    undefined,
  );

  receiverId = account.id;
});

test("AUTH-I004: persists the receiver and profile", async () => {
  assert.ok(receiverId);

  const account = await prisma.user.findUnique({
    where: {
      id: receiverId,
    },
    include: {
      profile: true,
    },
  });

  assert.ok(account);

  assert.equal(account.email, receiverEmail);
  assert.equal(account.role, "RECEIVER");

  assert.ok(account.profile);

  assert.equal(
    account.profile.displayName,
    receiverInput.displayName,
  );
});

test("AUTH-I005: stores an Argon2id password hash", async () => {
  assert.ok(receiverId);

  const account = await prisma.user.findUnique({
    where: {
      id: receiverId,
    },
    select: {
      passwordHash: true,
    },
  });

  assert.ok(account);

  assert.notEqual(
    account.passwordHash,
    password,
  );

  assert.ok(
    account.passwordHash.startsWith("$argon2id$"),
  );

  assert.equal(
    await argon2.verify(
      account.passwordHash,
      password,
    ),
    true,
  );
});

test("AUTH-I006: registration creates no session", async () => {
  assert.ok(receiverId);

  const sessions = await prisma.session.count({
    where: {
      userId: receiverId,
    },
  });

  assert.equal(sessions, 0);
});

test("AUTH-I007: registers a valid donor", async () => {
  const response = await api
    .post(endpoint)
    .set("Origin", origin)
    .send(donorInput)
    .expect(201);

  assert.equal(response.body.success, true);

  const account = response.body.data;

  assert.equal(account.email, donorEmail);
  assert.equal(account.role, "DONOR");

  assert.equal(
    account.profile.organizationName,
    donorInput.organizationName,
  );

  assert.equal(
    account.profile.organizationType,
    donorInput.organizationType,
  );

  assert.equal(
    account.profile.phone,
    donorInput.phone,
  );

  assert.equal(typeof account.id, "string");

  donorId = account.id;
  donorResponse = account;

  const stored = await prisma.user.findUnique({
    where: {
      id: donorId,
    },
    include: {
      profile: true,
    },
  });

  assert.ok(stored);
  assert.ok(stored.profile);

  assert.equal(stored.role, "DONOR");

  assert.equal(
    stored.profile.organizationName,
    donorInput.organizationName,
  );
});

test("AUTH-I008: returns only permitted account fields", () => {
  assert.ok(donorId);

  assert.ok(
    donorResponse &&
      typeof donorResponse === "object",
  );

  const account = donorResponse as Record<
    string,
    unknown
  >;

  assert.deepEqual(
    Object.keys(account).sort(),
    [
      "email",
      "id",
      "profile",
      "role",
    ],
  );

  const profile = account.profile as Record<
    string,
    unknown
  >;

  assert.deepEqual(
    Object.keys(profile).sort(),
    [
      "displayName",
      "organizationName",
      "organizationType",
      "phone",
    ],
  );

  assert.equal(
    JSON.stringify(account).includes(password),
    false,
  );
});

test("AUTH-I009: rejects duplicate normalized email", async () => {
  const response = await api
    .post(endpoint)
    .set("Origin", origin)
    .send({
      ...receiverInput,
      email: ` ${receiverEmail.toUpperCase()} `,
    })
    .expect(409);

  assert.equal(response.body.success, false);

  assert.equal(
    response.body.error.code,
    "ACCOUNT_CONFLICT",
  );

  const accounts = await prisma.user.count({
    where: {
      email: receiverEmail,
    },
  });

  assert.equal(accounts, 1);
});

test("AUTH-I010: rejects unsupported account roles", async () => {
  const response = await api
    .post(endpoint)
    .set("Origin", origin)
    .send({
      ...receiverInput,
      email: invalidRoleEmail,
      role: "ADMIN",
    })
    .expect(400);

  assert.equal(response.body.success, false);

  assert.equal(
    response.body.error.code,
    "VALIDATION_ERROR",
  );

  const account = await prisma.user.findUnique({
    where: {
      email: invalidRoleEmail,
    },
  });

  assert.equal(account, null);
});

test("AUTH-I011: rejects untrusted request origins", async () => {
  const response = await api
    .post(endpoint)
    .set(
      "Origin",
      "https://untrusted.example.test",
    )
    .send({
      ...receiverInput,
      email: invalidOriginEmail,
    })
    .expect(403);

  assert.equal(response.body.success, false);

  assert.equal(
    response.body.error.code,
    "FORBIDDEN",
  );

  const account = await prisma.user.findUnique({
    where: {
      email: invalidOriginEmail,
    },
  });

  assert.equal(account, null);
});

test("AUTH-I012: enforces registration rate limiting", async () => {
  const response = await api
    .post(endpoint)
    .set("Origin", origin)
    .send({
      ...receiverInput,
      email: limitedEmail,
    })
    .expect(429);

  assert.equal(response.body.success, false);

  assert.equal(
    response.body.error.code,
    "RATE_LIMIT_EXCEEDED",
  );

  assert.ok(
    Number(response.headers["retry-after"]) > 0,
  );

  const account = await prisma.user.findUnique({
    where: {
      email: limitedEmail,
    },
  });

  assert.equal(account, null);
});

test("SEC-Q004: registration persists the initial verification job", async () => {
  assert.ok(receiverId);

  const jobs = await prisma.accountEmailJob.findMany({
    where: {
      kind: "EMAIL_VERIFICATION",
      userId: receiverId,
      recipientEmail: receiverEmail,
    },
  });

  assert.equal(jobs.length, 1);

  assert.equal(
    jobs[0]?.status,
    "PENDING",
  );

  assert.equal(
    jobs[0]?.accountTokenId,
    null,
  );

  assert.equal(
    jobs[0]?.payloadCiphertext,
    null,
  );

  assert.equal(
    await prisma.accountToken.count({
      where: {
        userId: receiverId,
        purpose: "EMAIL_VERIFICATION",
      },
    }),
    0,
  );
});
