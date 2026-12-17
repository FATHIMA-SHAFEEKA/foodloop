import assert from "node:assert/strict";

import {
  randomUUID,
  createHash,
} from "node:crypto";

import {
  before,
  after,
  test,
} from "node:test";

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

const {
  isValidSessionToken,
} = await import(
  "../../src/modules/auth/session.service.js"
);

const api = request(app);

const endpoint = "/api/v1/auth/login";

const origin = authConfig.allowedOrigins[0]!;

const runId = randomUUID();

const receiverEmail =
  `login-receiver-${runId}@example.test`;

const donorEmail =
  `login-donor-${runId}@example.test`;

const disabledEmail =
  `login-disabled-${runId}@example.test`;

const unknownEmail =
  `login-unknown-${runId}@example.test`;

const password =
  "FoodLoop-Login-Test-Only-2026!";

const testEmails = [
  receiverEmail,
  donorEmail,
  disabledEmail,
  unknownEmail,
];

let databaseVerified = false;

let receiverId = "";
let donorId = "";
let disabledId = "";

let receiverToken = "";
let receiverCookie = "";

let receiverResponse: unknown;

let incorrectPasswordError: unknown;
let unknownAccountError: unknown;
let disabledAccountError: unknown;

let loginStartedAt = 0;
let loginCompletedAt = 0;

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

  const passwordHash =
    await hashPassword(password);

  const receiver = await prisma.user.create({
    data: {
      email: receiverEmail,
      passwordHash,
      role: "RECEIVER",

      profile: {
        create: {
          displayName: "Login Test Receiver",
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
          displayName: "Login Test Donor",
        },
      },
    },
  });

  donorId = donor.id;

  const disabled = await prisma.user.create({
    data: {
      email: disabledEmail,
      passwordHash,
      role: "RECEIVER",
      accountStatus: "DISABLED",

      profile: {
        create: {
          displayName: "Disabled Test Account",
        },
      },
    },
  });

  disabledId = disabled.id;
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

test("AUTH-I013: authenticates a valid receiver", async () => {
  loginStartedAt = Date.now();

  const response = await api
    .post(endpoint)
    .set("Origin", origin)
    .send({
      email: ` ${receiverEmail.toUpperCase()} `,
      password,
    })
    .expect(200);

  loginCompletedAt = Date.now();

  assert.equal(response.body.success, true);

  assert.equal(
    response.body.data.id,
    receiverId,
  );

  assert.equal(
    response.body.data.email,
    receiverEmail,
  );

  assert.equal(
    response.body.data.role,
    "RECEIVER",
  );

  assert.equal(
    response.headers["cache-control"],
    "no-store",
  );

  receiverResponse = response.body.data;

  const cookies =
    response.headers["set-cookie"] as
      | string[]
      | undefined;

  assert.ok(Array.isArray(cookies));

  const cookie = cookies.find((value) =>
    value.startsWith(
      `${authConfig.sessionCookieName}=`,
    ),
  );

  assert.ok(cookie);

  receiverCookie = cookie;

  const cookiePair = cookie.split(";")[0];

  assert.ok(cookiePair);

  receiverToken = cookiePair.slice(
    authConfig.sessionCookieName.length + 1,
  );
});

test("AUTH-I014: returns only permitted user information", () => {
  assert.ok(
    receiverResponse &&
      typeof receiverResponse === "object",
  );

  assert.deepEqual(
    Object.keys(receiverResponse).sort(),
    ["email", "id", "role"],
  );

  assert.ok(receiverToken);

  const serialized =
    JSON.stringify(receiverResponse);

  assert.equal(
    serialized.includes(password),
    false,
  );

  assert.equal(
    serialized.includes(receiverToken),
    false,
  );
});

test("AUTH-I015: applies session cookie security attributes", () => {
  assert.ok(receiverCookie);

  assert.match(
    receiverCookie,
    /;\s*HttpOnly(?:;|$)/i,
  );

  assert.match(
    receiverCookie,
    /;\s*SameSite=Lax(?:;|$)/i,
  );

  assert.match(
    receiverCookie,
    /;\s*Path=\/(?:;|$)/i,
  );

  assert.match(
    receiverCookie,
    /;\s*Expires=/i,
  );

  assert.doesNotMatch(
    receiverCookie,
    /;\s*Domain=/i,
  );

  assert.equal(
    /;\s*Secure(?:;|$)/i.test(receiverCookie),
    authConfig.secureCookies,
  );
});

test("AUTH-I016: generates a valid opaque session token", () => {
  assert.equal(
    isValidSessionToken(receiverToken),
    true,
  );

  assert.equal(receiverToken.length, 43);

  assert.equal(
    Buffer.from(receiverToken, "base64url").length,
    32,
  );

  for (const invalid of [
    undefined,
    null,
    "",
    "invalid-token",
    "a".repeat(44),
    "!".repeat(43),
  ]) {
    assert.equal(
      isValidSessionToken(invalid),
      false,
    );
  }
});

test("AUTH-I017: stores only the session token digest", async () => {
  assert.ok(receiverId);
  assert.ok(receiverToken);

  const expectedDigest = createHash("sha256")
    .update(receiverToken, "utf8")
    .digest("hex");

  const sessions = await prisma.session.findMany({
    where: {
      userId: receiverId,
    },
  });

  assert.equal(sessions.length, 1);

  const session = sessions[0];

  assert.ok(session);

  assert.equal(
    session.tokenHash,
    expectedDigest,
  );

  assert.notEqual(
    session.tokenHash,
    receiverToken,
  );

  assert.equal(session.tokenHash.length, 64);
  assert.equal(session.revokedAt, null);
  assert.ok(session.lastUsedAt);
});

test("AUTH-I018: applies the absolute session lifetime", async () => {
  const session = await prisma.session.findFirst({
    where: {
      userId: receiverId,
    },
  });

  assert.ok(session);

  const expiry = session.expiresAt.getTime();

  assert.ok(
    expiry >=
      loginStartedAt +
        authConfig.sessionAbsoluteLifetimeMs,
  );

  assert.ok(
    expiry <=
      loginCompletedAt +
        authConfig.sessionAbsoluteLifetimeMs,
  );
});

test("AUTH-I019: authenticates a valid donor", async () => {
  const response = await api
    .post(endpoint)
    .set("Origin", origin)
    .send({
      email: donorEmail,
      password,
    })
    .expect(200);

  assert.equal(response.body.success, true);

  assert.equal(
    response.body.data.id,
    donorId,
  );

  assert.equal(
    response.body.data.role,
    "DONOR",
  );

  const sessions = await prisma.session.count({
    where: {
      userId: donorId,
    },
  });

  assert.equal(sessions, 1);
});

test("AUTH-I020: rejects an incorrect password", async () => {
  const response = await api
    .post(endpoint)
    .set("Origin", origin)
    .send({
      email: receiverEmail,
      password: "Incorrect-Test-Password",
    })
    .expect(401);

  assert.equal(response.body.success, false);

  assert.equal(
    response.body.error.code,
    "INVALID_CREDENTIALS",
  );

  assert.equal(
    response.headers["set-cookie"],
    undefined,
  );

  incorrectPasswordError = response.body.error;

  const sessions = await prisma.session.count({
    where: {
      userId: receiverId,
    },
  });

  assert.equal(sessions, 1);
});

test("AUTH-I021: rejects an unknown account", async () => {
  const response = await api
    .post(endpoint)
    .set("Origin", origin)
    .send({
      email: unknownEmail,
      password,
    })
    .expect(401);

  assert.equal(response.body.success, false);

  assert.equal(
    response.body.error.code,
    "INVALID_CREDENTIALS",
  );

  assert.equal(
    response.headers["set-cookie"],
    undefined,
  );

  unknownAccountError = response.body.error;
});

test("AUTH-I022: rejects a disabled account", async () => {
  const response = await api
    .post(endpoint)
    .set("Origin", origin)
    .send({
      email: disabledEmail,
      password,
    })
    .expect(401);

  assert.equal(response.body.success, false);

  assert.equal(
    response.body.error.code,
    "INVALID_CREDENTIALS",
  );

  assert.equal(
    response.headers["set-cookie"],
    undefined,
  );

  disabledAccountError = response.body.error;

  const sessions = await prisma.session.count({
    where: {
      userId: disabledId,
    },
  });

  assert.equal(sessions, 0);
});

test("AUTH-I023: returns generic credential errors", () => {
  assert.ok(incorrectPasswordError);
  assert.ok(unknownAccountError);
  assert.ok(disabledAccountError);

  assert.deepEqual(
    incorrectPasswordError,
    unknownAccountError,
  );

  assert.deepEqual(
    incorrectPasswordError,
    disabledAccountError,
  );

  assert.deepEqual(
    incorrectPasswordError,
    {
      code: "INVALID_CREDENTIALS",
      message: "Invalid email or password.",
    },
  );
});

test(
  "AUTH-I024: limits repeated credential failures",
  async () => {
    // AUTH-I020 already recorded one receiver failure.

    for (let attempt = 0; attempt < 4; attempt++) {
      const response = await api
        .post(endpoint)
        .set("Origin", origin)
        .send({
          email: receiverEmail,
          password: "Incorrect-Test-Password",
        })
        .expect(401);

      assert.equal(
        response.body.error.code,
        "INVALID_CREDENTIALS",
      );
    }

    const response = await api
      .post(endpoint)
      .set("Origin", origin)
      .send({
        email: receiverEmail,
        password,
      })
      .expect(429);

    assert.equal(
      response.body.error.code,
      "RATE_LIMIT_EXCEEDED",
    );

    assert.ok(
      Number(response.headers["retry-after"]) > 0,
    );

    assert.equal(
      response.headers["set-cookie"],
      undefined,
    );

    const sessions = await prisma.session.count({
      where: { userId: receiverId },
    });

    assert.equal(sessions, 1);
  },
);

test(
  "AUTH-I078: normalized email shares the failure limit",
  async () => {
    const response = await api
      .post(endpoint)
      .set("Origin", origin)
      .send({
        email: ` ${receiverEmail.toUpperCase()} `,
        password,
      })
      .expect(429);

    assert.equal(
      response.body.error.code,
      "RATE_LIMIT_EXCEEDED",
    );
  },
);

test(
  "AUTH-I079: another account remains accessible",
  async () => {
    const response = await api
      .post(endpoint)
      .set("Origin", origin)
      .send({
        email: donorEmail,
        password,
      })
      .expect(200);

    assert.equal(
      response.body.data.id,
      donorId,
    );
  },
);

test(
  "AUTH-I080: successful logins do not exhaust the account failure limit",
  async () => {
    for (let attempt = 0; attempt < 5; attempt++) {
      const response = await api
        .post(endpoint)
        .set("Origin", origin)
        .send({
          email: donorEmail,
          password,
        })
        .expect(200);

      assert.equal(
        response.body.data.id,
        donorId,
      );
    }
  },
);

test(
  "AUTH-I081: client limit includes invalid requests",
  async () => {
    // Earlier tests issued 17 login requests.
    // Three invalid requests reach the client limit.

    for (let attempt = 0; attempt < 3; attempt++) {
      const response = await api
        .post(endpoint)
        .set("Origin", origin)
        .send({
          email: "invalid-email",
          password,
        })
        .expect(400);

      assert.equal(
        response.body.error.code,
        "VALIDATION_ERROR",
      );
    }
  },
);

test(
  "AUTH-I082: client limit blocks further login requests",
  async () => {
    const previousSessions =
      await prisma.session.count({
        where: { userId: donorId },
      });

    const response = await api
      .post(endpoint)
      .set("Origin", origin)
      .send({
        email: donorEmail,
        password,
      })
      .expect(429);

    assert.equal(
      response.body.error.code,
      "RATE_LIMIT_EXCEEDED",
    );

    assert.ok(
      Number(response.headers["retry-after"]) > 0,
    );

    assert.equal(
      response.headers["cache-control"],
      "no-store",
    );

    assert.equal(
      response.headers["set-cookie"],
      undefined,
    );

    assert.equal(
      await prisma.session.count({
        where: { userId: donorId },
      }),
      previousSessions,
    );
  },
);
