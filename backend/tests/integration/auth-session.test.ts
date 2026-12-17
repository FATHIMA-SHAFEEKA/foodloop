import assert from "node:assert/strict";

import {
  createHash,
  randomBytes,
  randomUUID,
} from "node:crypto";

import {
  before,
  after,
  test,
} from "node:test";

import express from "express";
import cookieParser from "cookie-parser";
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

const { authenticate } = await import(
  "../../src/middleware/authenticate.middleware.js"
);

const { authorize } = await import(
  "../../src/middleware/authorize.middleware.js"
);

const { AppError } = await import(
  "../../src/errors/app-error.js"
);

const { hashPassword } = await import(
  "../../src/modules/auth/password.service.js"
);

// Test configuration

const api = request(app);

const endpoint = "/api/v1/auth/me";

const runId = randomUUID();

const receiverEmail =
  `session-receiver-${runId}@example.test`;

const donorEmail =
  `session-donor-${runId}@example.test`;

const disabledEmail =
  `session-disabled-${runId}@example.test`;

const testEmails = [
  receiverEmail,
  donorEmail,
  disabledEmail,
];

let databaseVerified = false;

let receiverId: string;
let donorId: string;
let disabledId: string;

// Session fixture helper

interface SessionOverrides {
  expiresAt?: Date;
  revokedAt?: Date | null;
  lastUsedAt?: Date | null;
  createdAt?: Date;
}

async function createTestSession(
  userId: string,
  overrides: SessionOverrides = {},
) {
  const token = randomBytes(32)
    .toString("base64url");

  const tokenHash = createHash("sha256")
    .update(token, "utf8")
    .digest("hex");

  const now = new Date();

  const session = await prisma.session.create({
    data: {
      userId,
      tokenHash,

      expiresAt: new Date(
        now.getTime() +
          authConfig.sessionAbsoluteLifetimeMs,
      ),

      lastUsedAt: now,

      ...overrides,
    },
  });

  return {
    id: session.id,
    token,
    expiresAt: session.expiresAt,
  };
}

function sessionCookie(
  token: string,
): string {
  return `${authConfig.sessionCookieName}=${token}`;
}

function assertAuthenticationRequired(
  response: {
    status: number;
    body: unknown;
  },
): void {
  assert.equal(response.status, 401);

  assert.deepEqual(response.body, {
    success: false,

    error: {
      code: "AUTHENTICATION_REQUIRED",
      message: "Authentication is required.",
    },
  });
}

// Test-only authorization application

const authorizationApp = express();

authorizationApp.use(cookieParser());

authorizationApp.get(
  "/donor-only",
  authenticate,
  authorize("DONOR"),

  (_req, res) => {
    res.status(200).json({
      success: true,
    });
  },
);

authorizationApp.get(
  "/receiver-only",
  authenticate,
  authorize("RECEIVER"),

  (_req, res) => {
    res.status(200).json({
      success: true,
    });
  },
);

const authorizationErrorHandler:
  import("express").ErrorRequestHandler =
    (error, _req, res, _next) => {
      if (error instanceof AppError) {
        res.status(error.statusCode).json({
          success: false,

          error: {
            code: error.code,
            message: error.message,
          },
        });

        return;
      }

      res.status(500).json({
        success: false,
      });
    };

authorizationApp.use(
  authorizationErrorHandler,
);

const authorizationApi = request(
  authorizationApp,
);

// Database setup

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
    "FoodLoop-Session-Test-Only-2026!",
  );

  const receiver = await prisma.user.create({
    data: {
      email: receiverEmail,
      passwordHash,
      role: "RECEIVER",

      profile: {
        create: {
          displayName: "Session Test Receiver",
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
          displayName: "Session Test Donor",
          organizationName: "Test Bakery",
          organizationType: "Bakery",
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

// Targeted database cleanup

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

// Current account tests

test(
  "AUTH-I025: authenticated receiver retrieves own account",
  async () => {
    const session = await createTestSession(
      receiverId,
    );

    const response = await api
      .get(endpoint)
      .set(
        "Cookie",
        sessionCookie(session.token),
      );

    assert.equal(response.status, 200);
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
  },
);

test(
  "AUTH-I026: authenticated donor retrieves own account",
  async () => {
    const session = await createTestSession(
      donorId,
    );

    const response = await api
      .get(endpoint)
      .set(
        "Cookie",
        sessionCookie(session.token),
      );

    assert.equal(response.status, 200);

    assert.equal(
      response.body.data.id,
      donorId,
    );

    assert.equal(
      response.body.data.role,
      "DONOR",
    );

    assert.equal(
      response.body.data.profile.organizationName,
      "Test Bakery",
    );
  },
);

test(
  "AUTH-I027: current account returns only safe fields",
  async () => {
    const session = await createTestSession(
      receiverId,
    );

    const response = await api
      .get(endpoint)
      .set(
        "Cookie",
        sessionCookie(session.token),
      );

    assert.equal(response.status, 200);

    assert.deepEqual(
      Object.keys(response.body.data).sort(),
      [
        "email",
        "id",
        "profile",
        "role",
      ],
    );

    assert.deepEqual(
      Object.keys(
        response.body.data.profile,
      ).sort(),
      [
        "displayName",
        "organizationName",
        "organizationType",
        "phone",
        "preferredLocation",
        "profileImageUrl",
      ],
    );

    assert.equal(
      JSON.stringify(response.body)
        .includes(session.token),
      false,
    );
  },
);

// Invalid session tests

test(
  "AUTH-I028: rejects a missing session cookie",
  async () => {
    const response = await api.get(endpoint);

    assertAuthenticationRequired(response);
  },
);

test(
  "AUTH-I029: rejects a malformed session token",
  async () => {
    const response = await api
      .get(endpoint)
      .set(
        "Cookie",
        sessionCookie("invalid-token"),
      );

    assertAuthenticationRequired(response);
  },
);

test(
  "AUTH-I030: rejects an unknown session token",
  async () => {
    const token = randomBytes(32)
      .toString("base64url");

    const response = await api
      .get(endpoint)
      .set(
        "Cookie",
        sessionCookie(token),
      );

    assertAuthenticationRequired(response);
  },
);

test(
  "AUTH-I031: rejects a revoked session",
  async () => {
    const session = await createTestSession(
      receiverId,
      {
        revokedAt: new Date(),
      },
    );

    const response = await api
      .get(endpoint)
      .set(
        "Cookie",
        sessionCookie(session.token),
      );

    assertAuthenticationRequired(response);
  },
);

test(
  "AUTH-I032: rejects an absolutely expired session",
  async () => {
    const session = await createTestSession(
      receiverId,
      {
        expiresAt: new Date(
          Date.now() - 60_000,
        ),
      },
    );

    const response = await api
      .get(endpoint)
      .set(
        "Cookie",
        sessionCookie(session.token),
      );

    assertAuthenticationRequired(response);
  },
);

test(
  "AUTH-I033: rejects an idle-expired session",
  async () => {
    const oldActivity = new Date(
      Date.now() -
        authConfig.sessionIdleLifetimeMs -
        60_000,
    );

    const session = await createTestSession(
      receiverId,
      {
        createdAt: oldActivity,
        lastUsedAt: oldActivity,
      },
    );

    const response = await api
      .get(endpoint)
      .set(
        "Cookie",
        sessionCookie(session.token),
      );

    assertAuthenticationRequired(response);
  },
);

test(
  "AUTH-I034: rejects sessions belonging to disabled accounts",
  async () => {
    const session = await createTestSession(
      disabledId,
    );

    const response = await api
      .get(endpoint)
      .set(
        "Cookie",
        sessionCookie(session.token),
      );

    assertAuthenticationRequired(response);
  },
);

// Session lifecycle tests

test(
  "AUTH-I035: valid requests update session activity",
  async () => {
    const oldActivity = new Date(
      Date.now() - 60_000,
    );

    const session = await createTestSession(
      receiverId,
      {
        createdAt: oldActivity,
        lastUsedAt: oldActivity,
      },
    );

    const response = await api
      .get(endpoint)
      .set(
        "Cookie",
        sessionCookie(session.token),
      );

    assert.equal(response.status, 200);

    const stored =
      await prisma.session.findUniqueOrThrow({
        where: {
          id: session.id,
        },
      });

    assert.ok(stored.lastUsedAt);

    assert.ok(
      stored.lastUsedAt.getTime() >
        oldActivity.getTime(),
    );
  },
);

test(
  "AUTH-I036: authenticated requests preserve absolute expiration",
  async () => {
    const session = await createTestSession(
      receiverId,
    );

    const response = await api
      .get(endpoint)
      .set(
        "Cookie",
        sessionCookie(session.token),
      );

    assert.equal(response.status, 200);

    const stored =
      await prisma.session.findUniqueOrThrow({
        where: {
          id: session.id,
        },
      });

    assert.equal(
      stored.expiresAt.getTime(),
      session.expiresAt.getTime(),
    );
  },
);

// Role-based authorization tests

test(
  "AUTH-I037: donor-only authorization accepts donors",
  async () => {
    const session = await createTestSession(
      donorId,
    );

    const response = await authorizationApi
      .get("/donor-only")
      .set(
        "Cookie",
        sessionCookie(session.token),
      );

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
  },
);

test(
  "AUTH-I038: donor-only authorization rejects receivers",
  async () => {
    const session = await createTestSession(
      receiverId,
    );

    const response = await authorizationApi
      .get("/donor-only")
      .set(
        "Cookie",
        sessionCookie(session.token),
      );

    assert.equal(response.status, 403);

    assert.equal(
      response.body.error.code,
      "FORBIDDEN",
    );
  },
);

test(
  "AUTH-I039: receiver-only authorization accepts receivers",
  async () => {
    const session = await createTestSession(
      receiverId,
    );

    const response = await authorizationApi
      .get("/receiver-only")
      .set(
        "Cookie",
        sessionCookie(session.token),
      );

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
  },
);

test(
  "AUTH-I040: receiver-only authorization rejects donors",
  async () => {
    const session = await createTestSession(
      donorId,
    );

    const response = await authorizationApi
      .get("/receiver-only")
      .set(
        "Cookie",
        sessionCookie(session.token),
      );

    assert.equal(response.status, 403);

    assert.equal(
      response.body.error.code,
      "FORBIDDEN",
    );
  },
);