import assert from "node:assert/strict";

import {
  randomUUID,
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

const { createSession } = await import(
  "../../src/modules/auth/session.service.js"
);

const api = request(app);

const csrfEndpoint =
  "/api/v1/auth/csrf-token";

const logoutEndpoint =
  "/api/v1/auth/logout";

const currentAccountEndpoint =
  "/api/v1/auth/me";

const origin =
  authConfig.allowedOrigins[0]!;

const testEmail =
  `logout-${randomUUID()}@example.test`;

let databaseVerified = false;

let userId: string;

let sessionId: string;
let sessionToken: string;

let secondSessionId: string;
let secondSessionToken: string;

let csrfToken: string;
let secondCsrfToken: string;

function sessionCookie(
  token: string,
): string {
  return `${authConfig.sessionCookieName}=${token}`;
}

async function assertSessionActive(
  id: string,
): Promise<void> {
  const session =
    await prisma.session.findUniqueOrThrow({
      where: { id },
    });

  assert.equal(session.revokedAt, null);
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
    "FoodLoop-Logout-Test-Only-2026!",
  );

  const user = await prisma.user.create({
    data: {
      email: testEmail,
      passwordHash,
      role: "RECEIVER",

      profile: {
        create: {
          displayName: "Logout Test Receiver",
        },
      },
    },
  });

  userId = user.id;

  const session = await createSession(userId);

  sessionId = session.id;
  sessionToken = session.token;

  const secondSession =
    await createSession(userId);

  secondSessionId = secondSession.id;
  secondSessionToken = secondSession.token;
});

after(async () => {
  try {
    if (databaseVerified) {
      await prisma.user.deleteMany({
        where: {
          email: testEmail,
        },
      });

      assert.equal(
        await prisma.user.count({
          where: {
            email: testEmail,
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
  "AUTH-I041: authenticated user obtains a CSRF token",
  async () => {
    const response = await api
      .get(csrfEndpoint)
      .set("Cookie", sessionCookie(sessionToken))
      .expect(200);

    assert.equal(response.body.success, true);

    csrfToken = response.body.data.csrfToken;

    assert.match(
      csrfToken,
      /^[a-f0-9]{64}$/,
    );

    assert.equal(
      response.headers["cache-control"],
      "no-store",
    );

    assert.deepEqual(
      Object.keys(response.body.data),
      ["csrfToken"],
    );

    assert.notEqual(
      csrfToken,
      sessionToken,
    );

    assert.equal(
      response.text.includes(sessionToken),
      false,
    );
  },
);

test(
  "AUTH-I042: repeated CSRF requests return the same token",
  async () => {
    const response = await api
      .get(csrfEndpoint)
      .set("Cookie", sessionCookie(sessionToken))
      .expect(200);

    assert.equal(
      response.body.data.csrfToken,
      csrfToken,
    );
  },
);

test(
  "AUTH-I043: different sessions receive different CSRF tokens",
  async () => {
    const response = await api
      .get(csrfEndpoint)
      .set(
        "Cookie",
        sessionCookie(secondSessionToken),
      )
      .expect(200);

    secondCsrfToken =
      response.body.data.csrfToken;

    assert.match(
      secondCsrfToken,
      /^[a-f0-9]{64}$/,
    );

    assert.notEqual(
      csrfToken,
      secondCsrfToken,
    );
  },
);

test(
  "AUTH-I044: rejects CSRF retrieval without authentication",
  async () => {
    const response = await api
      .get(csrfEndpoint)
      .expect(401);

    assert.equal(
      response.body.error.code,
      "AUTHENTICATION_REQUIRED",
    );
  },
);

test(
  "AUTH-I045: rejects logout without a CSRF token",
  async () => {
    const response = await api
      .post(logoutEndpoint)
      .set("Origin", origin)
      .set("Cookie", sessionCookie(sessionToken))
      .expect(403);

    assert.equal(
      response.body.error.code,
      "FORBIDDEN",
    );

    await assertSessionActive(sessionId);
  },
);

test(
  "AUTH-I046: rejects logout with an incorrect CSRF token",
  async () => {
    const replacement =
      csrfToken[0] === "a" ? "b" : "a";

    const incorrectToken =
      replacement + csrfToken.slice(1);

    await api
      .post(logoutEndpoint)
      .set("Origin", origin)
      .set("Cookie", sessionCookie(sessionToken))
      .set("X-CSRF-Token", incorrectToken)
      .expect(403);

    await assertSessionActive(sessionId);
  },
);

test(
  "AUTH-I047: rejects a CSRF token from another session",
  async () => {
    await api
      .post(logoutEndpoint)
      .set("Origin", origin)
      .set("Cookie", sessionCookie(sessionToken))
      .set("X-CSRF-Token", secondCsrfToken)
      .expect(403);

    await assertSessionActive(sessionId);
    await assertSessionActive(secondSessionId);
  },
);

test(
  "AUTH-I048: rejects logout from an untrusted origin",
  async () => {
    await api
      .post(logoutEndpoint)
      .set(
        "Origin",
        "https://untrusted.example.test",
      )
      .set("Cookie", sessionCookie(sessionToken))
      .set("X-CSRF-Token", csrfToken)
      .expect(403);

    await assertSessionActive(sessionId);
  },
);

test(
  "AUTH-I049: rejects logout without an origin",
  async () => {
    await api
      .post(logoutEndpoint)
      .set("Cookie", sessionCookie(sessionToken))
      .set("X-CSRF-Token", csrfToken)
      .expect(403);

    await assertSessionActive(sessionId);
  },
);

test(
  "AUTH-I050: valid logout revokes the session and clears the cookie",
  async () => {
    const response = await api
      .post(logoutEndpoint)
      .set("Origin", origin)
      .set("Cookie", sessionCookie(sessionToken))
      .set("X-CSRF-Token", csrfToken)
      .expect(204);

    assert.equal(response.text, "");

    assert.equal(
      response.headers["cache-control"],
      "no-store",
    );

    const session =
      await prisma.session.findUniqueOrThrow({
        where: {
          id: sessionId,
        },
      });

    assert.ok(
      session.revokedAt instanceof Date,
    );

    const rawCookies =
      response.headers["set-cookie"];

    assert.ok(rawCookies);

    const cookies = Array.isArray(rawCookies)
      ? rawCookies
      : [rawCookies];

    const clearedCookie = cookies.find(
      (cookie: string) =>
        cookie.startsWith(
          `${authConfig.sessionCookieName}=;`,
        ),
    );

    assert.ok(clearedCookie);

    assert.match(clearedCookie, /HttpOnly/i);
    assert.match(clearedCookie, /SameSite=Lax/i);
    assert.match(clearedCookie, /Path=\//i);
    assert.match(clearedCookie, /Expires=/i);

    assert.equal(
      /;\s*Secure(?:;|$)/i.test(clearedCookie),
      authConfig.secureCookies,
    );
  },
);

test(
  "AUTH-I051: revoked session cannot access protected endpoints",
  async () => {
    await api
      .get(currentAccountEndpoint)
      .set("Cookie", sessionCookie(sessionToken))
      .expect(401);
  },
);

test(
  "AUTH-I052: revoked session cannot obtain a CSRF token",
  async () => {
    await api
      .get(csrfEndpoint)
      .set("Cookie", sessionCookie(sessionToken))
      .expect(401);
  },
);

test(
  "AUTH-I053: repeated logout is idempotent",
  async () => {
    const previousSession =
      await prisma.session.findUniqueOrThrow({
        where: {
          id: sessionId,
        },
      });

    await api
      .post(logoutEndpoint)
      .set("Origin", origin)
      .set("Cookie", sessionCookie(sessionToken))
      .expect(204);

    const currentSession =
      await prisma.session.findUniqueOrThrow({
        where: {
          id: sessionId,
        },
      });

    assert.deepEqual(
      currentSession.revokedAt,
      previousSession.revokedAt,
    );
  },
);

test(
  "AUTH-I054: logout without a session succeeds safely",
  async () => {
    const response = await api
      .post(logoutEndpoint)
      .set("Origin", origin)
      .expect(204);

    assert.equal(response.text, "");
  },
);

test(
  "AUTH-I055: logout does not revoke other sessions",
  async () => {
    await assertSessionActive(secondSessionId);

    const response = await api
      .get(currentAccountEndpoint)
      .set(
        "Cookie",
        sessionCookie(secondSessionToken),
      )
      .expect(200);

    assert.equal(
      response.body.data.id,
      userId,
    );
  },
);