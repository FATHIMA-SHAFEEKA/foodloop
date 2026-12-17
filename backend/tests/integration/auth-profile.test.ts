import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { before, after, test } from "node:test";

import request from "supertest";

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

const { hashPassword } = await import(
  "../../src/modules/auth/password.service.js"
);

const { createSession } = await import(
  "../../src/modules/auth/session.service.js"
);

const api = request(app);

const endpoint = "/api/v1/users/me/profile";

const csrfEndpoint = "/api/v1/auth/csrf-token";

const origin = authConfig.allowedOrigins[0]!;

const runId = randomUUID();

const receiverEmail =
  `profile-receiver-${runId}@example.test`;

const donorEmail =
  `profile-donor-${runId}@example.test`;

const testEmails = [
  receiverEmail,
  donorEmail,
];

let databaseVerified = false;

let receiverId: string;
let donorId: string;

let receiverToken: string;
let donorToken: string;

let receiverCsrf: string;
let donorCsrf: string;

function sessionCookie(token: string): string {
  return `${authConfig.sessionCookieName}=${token}`;
}

function receiverPatch() {
  return api
    .patch(endpoint)
    .set("Origin", origin)
    .set("Cookie", sessionCookie(receiverToken))
    .set("X-CSRF-Token", receiverCsrf);
}

async function readProfile(userId: string) {
  return prisma.userProfile.findUniqueOrThrow({
    where: { userId },
  });
}

before(async () => {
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

  const passwordHash = await hashPassword(
    "FoodLoop-Profile-Test-Only-2026!",
  );

  const receiver = await prisma.user.create({
    data: {
      email: receiverEmail,
      passwordHash,
      role: "RECEIVER",

      profile: {
        create: {
          displayName: "Profile Test Receiver",
          phone: "0000000000",
          preferredLocation: "Colombo",
        },
      },
    },
  });

  receiverId = receiver.id;

  const donor = await prisma.user.create({
    data: {
      email: donorEmail,
      passwordHash,
      role: "DONOR",

      profile: {
        create: {
          displayName: "Profile Test Donor",
          organizationName: "Test Bakery",
          organizationType: "Bakery",
          preferredLocation: "Gampaha",
        },
      },
    },
  });

  donorId = donor.id;

  const receiverSession =
    await createSession(receiverId);

  receiverToken = receiverSession.token;

  const donorSession =
    await createSession(donorId);

  donorToken = donorSession.token;

  const receiverCsrfResponse = await api
    .get(csrfEndpoint)
    .set("Cookie", sessionCookie(receiverToken))
    .expect(200);

  receiverCsrf =
    receiverCsrfResponse.body.data.csrfToken;

  const donorCsrfResponse = await api
    .get(csrfEndpoint)
    .set("Cookie", sessionCookie(donorToken))
    .expect(200);

  donorCsrf =
    donorCsrfResponse.body.data.csrfToken;

  assert.match(receiverCsrf, /^[a-f0-9]{64}$/);
  assert.match(donorCsrf, /^[a-f0-9]{64}$/);
});

after(async () => {
  try {
    if (databaseVerified) {
      await prisma.user.deleteMany({
        where: {
          email: {
            in: testEmails,
          },
        },
      });

      assert.equal(
        await prisma.user.count({
          where: {
            email: {
              in: testEmails,
            },
          },
        }),
        0,
      );
    }
  } finally {
    await disconnectDatabase();
  }
});

test(
  "AUTH-I056: receiver retrieves own profile",
  async () => {
    const response = await api
      .get(endpoint)
      .set("Cookie", sessionCookie(receiverToken))
      .expect(200);

    assert.equal(response.body.success, true);

    assert.equal(
      response.body.data.displayName,
      "Profile Test Receiver",
    );

    assert.equal(
      response.body.data.preferredLocation,
      "Colombo",
    );

    assert.equal(
      response.headers["cache-control"],
      "no-store",
    );
  },
);

test(
  "AUTH-I057: donor retrieves own profile",
  async () => {
    const response = await api
      .get(endpoint)
      .set("Cookie", sessionCookie(donorToken))
      .expect(200);

    assert.equal(
      response.body.data.displayName,
      "Profile Test Donor",
    );

    assert.equal(
      response.body.data.organizationName,
      "Test Bakery",
    );
  },
);

test(
  "AUTH-I058: profile response contains only permitted fields",
  async () => {
    const response = await api
      .get(endpoint)
      .set("Cookie", sessionCookie(receiverToken))
      .expect(200);

    assert.deepEqual(
      Object.keys(response.body.data).sort(),
      [
        "displayName",
        "phone",
        "organizationName",
        "organizationType",
        "preferredLocation",
        "profileImageUrl",
      ].sort(),
    );

    assert.equal(
      response.text.includes(receiverToken),
      false,
    );
  },
);

test(
  "AUTH-I059: unauthenticated profile retrieval is rejected",
  async () => {
    const response = await api
      .get(endpoint)
      .expect(401);

    assert.equal(
      response.body.error.code,
      "AUTHENTICATION_REQUIRED",
    );
  },
);

test(
  "AUTH-I060: receiver updates own profile",
  async () => {
    const response = await receiverPatch()
      .send({
        displayName: "Updated Receiver",
        preferredLocation: "Negombo",
      })
      .expect(200);

    assert.equal(
      response.body.data.displayName,
      "Updated Receiver",
    );

    assert.equal(
      response.body.data.preferredLocation,
      "Negombo",
    );

    assert.equal(
      response.headers["cache-control"],
      "no-store",
    );
  },
);

test(
  "AUTH-I061: profile updates persist in MySQL",
  async () => {
    const profile = await readProfile(receiverId);

    assert.equal(
      profile.displayName,
      "Updated Receiver",
    );

    assert.equal(
      profile.preferredLocation,
      "Negombo",
    );
  },
);

test(
  "AUTH-I062: partial update preserves omitted fields",
  async () => {
    await receiverPatch()
      .send({
        preferredLocation: "Colombo",
      })
      .expect(200);

    const profile = await readProfile(receiverId);

    assert.equal(
      profile.displayName,
      "Updated Receiver",
    );

    assert.equal(
      profile.phone,
      "0000000000",
    );

    assert.equal(
      profile.preferredLocation,
      "Colombo",
    );
  },
);

test(
  "AUTH-I063: nullable profile fields can be cleared",
  async () => {
    const response = await receiverPatch()
      .send({
        phone: null,
      })
      .expect(200);

    assert.equal(
      response.body.data.phone,
      null,
    );

    const profile = await readProfile(receiverId);

    assert.equal(profile.phone, null);
  },
);

test(
  "AUTH-I064: donor updates organization information",
  async () => {
    const response = await api
      .patch(endpoint)
      .set("Origin", origin)
      .set("Cookie", sessionCookie(donorToken))
      .set("X-CSRF-Token", donorCsrf)
      .send({
        organizationName: "Updated Bakery",
        organizationType: "Food Business",
      })
      .expect(200);

    assert.equal(
      response.body.data.organizationName,
      "Updated Bakery",
    );

    const profile = await readProfile(donorId);

    assert.equal(
      profile.organizationName,
      "Updated Bakery",
    );

    assert.equal(
      profile.organizationType,
      "Food Business",
    );
  },
);

test(
  "AUTH-I065: empty profile update is rejected",
  async () => {
    const response = await receiverPatch()
      .send({})
      .expect(400);

    assert.equal(
      response.body.error.code,
      "VALIDATION_ERROR",
    );
  },
);

test(
  "AUTH-I066: invalid profile values are rejected",
  async () => {
    const previous = await readProfile(receiverId);

    const invalidInputs = [
      { displayName: "   " },
      { displayName: null },
      { displayName: "a".repeat(121) },
      { phone: "1".repeat(33) },
      { preferredLocation: "a".repeat(151) },
    ];

    for (const input of invalidInputs) {
      const response = await receiverPatch()
        .send(input)
        .expect(400);

      assert.equal(
        response.body.error.code,
        "VALIDATION_ERROR",
      );
    }

    const current = await readProfile(receiverId);

    assert.deepEqual(current, previous);
  },
);

test(
  "AUTH-I067: protected account fields cannot be modified",
  async () => {
    const previousAccount =
      await prisma.user.findUniqueOrThrow({
        where: { id: receiverId },
      });

    const previousProfile =
      await readProfile(receiverId);

    const protectedFields = {
      email: "modified@example.test",
      role: "DONOR",
      accountStatus: "DISABLED",
      passwordHash: "invalid-hash",
      emailVerifiedAt: null,
      profileImageUrl: "https://example.test/image",
    };

    for (
      const [key, value] of
      Object.entries(protectedFields)
    ) {
      const response = await receiverPatch()
        .send({
          displayName: "Unauthorized Change",
          [key]: value,
        })
        .expect(400);

      assert.equal(
        response.body.error.code,
        "VALIDATION_ERROR",
      );
    }

    const currentAccount =
      await prisma.user.findUniqueOrThrow({
        where: { id: receiverId },
      });

    const currentProfile =
      await readProfile(receiverId);

    assert.deepEqual(
      currentAccount,
      previousAccount,
    );

    assert.deepEqual(
      currentProfile,
      previousProfile,
    );
  },
);

test(
  "AUTH-I068: another user's ID cannot be submitted",
  async () => {
    const previousDonor = await readProfile(donorId);

    const previousReceiver =
      await readProfile(receiverId);

    for (const field of ["id", "userId"]) {
      await receiverPatch()
        .send({
          [field]: donorId,
          displayName: "Unauthorized Change",
        })
        .expect(400);
    }

    assert.deepEqual(
      await readProfile(donorId),
      previousDonor,
    );

    assert.deepEqual(
      await readProfile(receiverId),
      previousReceiver,
    );
  },
);

test(
  "AUTH-I069: valid receiver update does not affect donor profile",
  async () => {
    const previousDonor = await readProfile(donorId);

    await receiverPatch()
      .send({
        displayName: "Receiver Isolation Test",
      })
      .expect(200);

    assert.deepEqual(
      await readProfile(donorId),
      previousDonor,
    );

    const receiver = await readProfile(receiverId);

    assert.equal(
      receiver.displayName,
      "Receiver Isolation Test",
    );
  },
);

test(
  "AUTH-I070: unauthenticated profile update is rejected",
  async () => {
    await api
      .patch(endpoint)
      .set("Origin", origin)
      .send({
        displayName: "Unauthorized Change",
      })
      .expect(401);
  },
);

test(
  "AUTH-I071: profile update requires a CSRF token",
  async () => {
    const previous = await readProfile(receiverId);

    const response = await api
      .patch(endpoint)
      .set("Origin", origin)
      .set("Cookie", sessionCookie(receiverToken))
      .send({
        displayName: "Unauthorized Change",
      })
      .expect(403);

    assert.equal(
      response.body.error.code,
      "FORBIDDEN",
    );

    assert.deepEqual(
      await readProfile(receiverId),
      previous,
    );
  },
);

test(
  "AUTH-I072: incorrect CSRF token is rejected",
  async () => {
    const previous = await readProfile(receiverId);

    const replacement =
      receiverCsrf[0] === "a" ? "b" : "a";

    const incorrectToken =
      replacement + receiverCsrf.slice(1);

    await api
      .patch(endpoint)
      .set("Origin", origin)
      .set("Cookie", sessionCookie(receiverToken))
      .set("X-CSRF-Token", incorrectToken)
      .send({
        displayName: "Unauthorized Change",
      })
      .expect(403);

    assert.deepEqual(
      await readProfile(receiverId),
      previous,
    );
  },
);

test(
  "AUTH-I073: another session's CSRF token is rejected",
  async () => {
    const previous = await readProfile(receiverId);

    await api
      .patch(endpoint)
      .set("Origin", origin)
      .set("Cookie", sessionCookie(receiverToken))
      .set("X-CSRF-Token", donorCsrf)
      .send({
        displayName: "Unauthorized Change",
      })
      .expect(403);

    assert.deepEqual(
      await readProfile(receiverId),
      previous,
    );
  },
);

test(
  "AUTH-I074: untrusted origin cannot update profile",
  async () => {
    const previous = await readProfile(receiverId);

    await api
      .patch(endpoint)
      .set("Origin", "https://untrusted.example.test")
      .set("Cookie", sessionCookie(receiverToken))
      .set("X-CSRF-Token", receiverCsrf)
      .send({
        displayName: "Unauthorized Change",
      })
      .expect(403);

    assert.deepEqual(
      await readProfile(receiverId),
      previous,
    );
  },
);

test(
  "AUTH-I075: unsupported content type is rejected",
  async () => {
    await receiverPatch()
      .set("Content-Type", "text/plain")
      .send("invalid profile update")
      .expect(415);
  },
);

test(
  "AUTH-I076: current account reflects updated profile",
  async () => {
    const response = await api
      .get("/api/v1/auth/me")
      .set("Cookie", sessionCookie(receiverToken))
      .expect(200);

    const profile = await readProfile(receiverId);

    assert.equal(
      response.body.data.id,
      receiverId,
    );

    assert.equal(
      response.body.data.profile.displayName,
      profile.displayName,
    );

    assert.equal(
      response.body.data.profile.preferredLocation,
      profile.preferredLocation,
    );
  },
);

test(
  "AUTH-I077: revoked sessions cannot access profile endpoints",
  async () => {
    await api
      .post("/api/v1/auth/logout")
      .set("Origin", origin)
      .set("Cookie", sessionCookie(receiverToken))
      .set("X-CSRF-Token", receiverCsrf)
      .expect(204);

    await api
      .get(endpoint)
      .set("Cookie", sessionCookie(receiverToken))
      .expect(401);

    await receiverPatch()
      .send({
        displayName: "Unauthorized Change",
      })
      .expect(401);
  },
);