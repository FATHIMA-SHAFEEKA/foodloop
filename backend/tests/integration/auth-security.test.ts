import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { before, after, test } from "node:test";

import request from "supertest";

import "../helpers/auth-test-environment.js";

const { default: app } =
  await import("../../src/app.js");

const {
  prisma,
  connectDatabase,
  disconnectDatabase,
} = await import("../../src/database/prisma.js");

const { authConfig } =
  await import("../../src/config/auth.js");

const { hashPassword } =
  await import(
    "../../src/modules/auth/password.service.js"
  );

const { createSession } =
  await import(
    "../../src/modules/auth/session.service.js"
  );

const { generateCsrfToken } =
  await import(
    "../../src/modules/auth/csrf.service.js"
  );

const api = request(app);

const accountEndpoint = "/api/v1/auth/me";
const logoutEndpoint = "/api/v1/auth/logout";

const origin = authConfig.allowedOrigins[0]!;

const runId = randomUUID();

const activeEmail =
  `security-active-${runId}@example.test`;

const disabledEmail =
  `security-disabled-${runId}@example.test`;

const testEmails = [
  activeEmail,
  disabledEmail,
];

let databaseVerified = false;

let activeUserId: string;
let disabledUserId: string;

function sessionCookie(token: string): string {
  return `${authConfig.sessionCookieName}=${token}`;
}

before(async () => {
  await connectDatabase();

  const databaseIdentity =
    await prisma.$queryRaw<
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
    databaseIdentity[0]?.databaseName,
    "foodloop_test",
  );

  assert.equal(
    databaseIdentity[0]?.databaseUser,
    "foodloop_tester@127.0.0.1",
  );

  assert.equal(
    databaseIdentity[0]?.timezone,
    "+00:00",
  );

  databaseVerified = true;

  const passwordHash = await hashPassword(
    "FoodLoop-Security-Test-Only-2026!",
  );

  const activeUser = await prisma.user.create({
    data: {
      email: activeEmail,
      passwordHash,
      role: "RECEIVER",

      profile: {
        create: {
          displayName: "Security Test Receiver",
        },
      },
    },
  });

  const disabledUser = await prisma.user.create({
    data: {
      email: disabledEmail,
      passwordHash,
      role: "DONOR",
      accountStatus: "DISABLED",

      profile: {
        create: {
          displayName: "Security Test Donor",
        },
      },
    },
  });

  activeUserId = activeUser.id;
  disabledUserId = disabledUser.id;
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

      const remaining = await prisma.user.count({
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

test(
  "AUTH-I083: authentication failures prevent caching",
  async () => {
    const response = await api
      .get(accountEndpoint)
      .expect(401);

    assert.equal(
      response.headers["cache-control"],
      "no-store",
    );

    assert.equal(
      response.body.error.code,
      "AUTHENTICATION_REQUIRED",
    );
  },
);

test(
  "AUTH-I084: session validation preserves newer activity timestamps",
  async () => {
    const session = await createSession(
      activeUserId,
    );

    const newerActivity = new Date(
      Date.now() + 60_000,
    );

    await prisma.session.update({
      where: {
        id: session.id,
      },

      data: {
        lastUsedAt: newerActivity,
      },
    });

    await api
      .get(accountEndpoint)
      .set(
        "Cookie",
        sessionCookie(session.token),
      )
      .expect(200);

    const stored =
      await prisma.session.findUniqueOrThrow({
        where: {
          id: session.id,
        },
      });

    assert.equal(
      stored.lastUsedAt?.getTime(),
      newerActivity.getTime(),
    );
  },
);

test(
  "AUTH-I085: concurrent authenticated requests remain valid",
  async () => {
    const session = await createSession(
      activeUserId,
    );

    const previousActivity = new Date(
      Date.now() - 60_000,
    );

    await prisma.session.update({
      where: {
        id: session.id,
      },

      data: {
        lastUsedAt: previousActivity,
      },
    });

    const responses = await Promise.all(
      Array.from(
        { length: 10 },
        () =>
          api
            .get(accountEndpoint)
            .set(
              "Cookie",
              sessionCookie(session.token),
            ),
      ),
    );

    for (const response of responses) {
      assert.equal(response.status, 200);

      assert.equal(
        response.body.data.id,
        activeUserId,
      );
    }

    const stored =
      await prisma.session.findUniqueOrThrow({
        where: {
          id: session.id,
        },
      });

    assert.ok(stored.lastUsedAt);

    assert.ok(
      stored.lastUsedAt.getTime() >
        previousActivity.getTime(),
    );

    assert.equal(
      stored.expiresAt.getTime(),
      session.expiresAt.getTime(),
    );

    assert.equal(stored.revokedAt, null);
  },
);

test(
  "AUTH-I086: rejected logout does not refresh session activity",
  async () => {
    const session = await createSession(
      activeUserId,
    );

    const previousActivity = new Date(
      Date.now() - 60_000,
    );

    await prisma.session.update({
      where: {
        id: session.id,
      },

      data: {
        lastUsedAt: previousActivity,
      },
    });

    const response = await api
      .post(logoutEndpoint)
      .set("Origin", origin)
      .set(
        "Cookie",
        sessionCookie(session.token),
      )
      .expect(403);

    assert.equal(
      response.headers["cache-control"],
      "no-store",
    );

    const stored =
      await prisma.session.findUniqueOrThrow({
        where: {
          id: session.id,
        },
      });

    assert.equal(stored.revokedAt, null);

    assert.equal(
      stored.lastUsedAt?.getTime(),
      previousActivity.getTime(),
    );
  },
);

test(
  "AUTH-I087: successful logout does not refresh session activity",
  async () => {
    const session = await createSession(
      activeUserId,
    );

    const previousActivity = new Date(
      Date.now() - 60_000,
    );

    await prisma.session.update({
      where: {
        id: session.id,
      },

      data: {
        lastUsedAt: previousActivity,
      },
    });

    const csrfToken =
      generateCsrfToken(session.token);

    await api
      .post(logoutEndpoint)
      .set("Origin", origin)
      .set(
        "Cookie",
        sessionCookie(session.token),
      )
      .set("X-CSRF-Token", csrfToken)
      .expect(204);

    const stored =
      await prisma.session.findUniqueOrThrow({
        where: {
          id: session.id,
        },
      });

    assert.ok(stored.revokedAt instanceof Date);

    assert.equal(
      stored.lastUsedAt?.getTime(),
      previousActivity.getTime(),
    );
  },
);

test(
  "AUTH-I088: logout revokes an absolutely expired session",
  async () => {
    const session = await createSession(
      activeUserId,
    );

    const csrfToken =
      generateCsrfToken(session.token);

    await prisma.session.update({
      where: {
        id: session.id,
      },

      data: {
        createdAt: new Date(
          Date.now() - 120_000,
        ),

        lastUsedAt: new Date(
          Date.now() - 120_000,
        ),

        expiresAt: new Date(
          Date.now() - 60_000,
        ),
      },
    });

    await api
      .get(accountEndpoint)
      .set(
        "Cookie",
        sessionCookie(session.token),
      )
      .expect(401);

    await api
      .post(logoutEndpoint)
      .set("Origin", origin)
      .set(
        "Cookie",
        sessionCookie(session.token),
      )
      .set("X-CSRF-Token", csrfToken)
      .expect(204);

    const stored =
      await prisma.session.findUniqueOrThrow({
        where: {
          id: session.id,
        },
      });

    assert.ok(stored.revokedAt instanceof Date);
  },
);

test(
  "AUTH-I089: logout revokes a disabled account session",
  async () => {
    const session = await createSession(
      disabledUserId,
    );

    const csrfToken =
      generateCsrfToken(session.token);

    await api
      .get(accountEndpoint)
      .set(
        "Cookie",
        sessionCookie(session.token),
      )
      .expect(401);

    await api
      .post(logoutEndpoint)
      .set("Origin", origin)
      .set(
        "Cookie",
        sessionCookie(session.token),
      )
      .set("X-CSRF-Token", csrfToken)
      .expect(204);

    const stored =
      await prisma.session.findUniqueOrThrow({
        where: {
          id: session.id,
        },
      });

    assert.ok(stored.revokedAt instanceof Date);
  },
);

test(
  "AUTH-I090: expired session logout clears the cookie without CSRF",
  async () => {
    const session = await createSession(
      activeUserId,
    );

    const previousActivity = new Date(
      Date.now() - 120_000,
    );

    await prisma.session.update({
      where: {
        id: session.id,
      },

      data: {
        createdAt: previousActivity,
        lastUsedAt: previousActivity,

        expiresAt: new Date(
          Date.now() - 60_000,
        ),
      },
    });

    await api
      .get(accountEndpoint)
      .set(
        "Cookie",
        sessionCookie(session.token),
      )
      .expect(401);

    const response = await api
      .post(logoutEndpoint)
      .set("Origin", origin)
      .set(
        "Cookie",
        sessionCookie(session.token),
      )
      .expect(204);

    assert.equal(response.text, "");

    assert.equal(
      response.headers["cache-control"],
      "no-store",
    );

    const cookies =
      response.headers["set-cookie"];

    assert.ok(cookies);

    assert.ok(
      [cookies].flat().some(
        (cookie: string) =>
          cookie.startsWith(
            `${authConfig.sessionCookieName}=;`,
          ) &&
          /Expires=/i.test(cookie),
      ),
    );

    const stored =
      await prisma.session.findUniqueOrThrow({
        where: {
          id: session.id,
        },
      });

    assert.equal(stored.revokedAt, null);

    assert.equal(
      stored.lastUsedAt?.getTime(),
      previousActivity.getTime(),
    );
  },
);

test(
  "AUTH-I091: idle-expired session logout clears the cookie without CSRF",
  async () => {
    const session = await createSession(
      activeUserId,
    );

    const previousActivity = new Date(
      Date.now() -
        authConfig.sessionIdleLifetimeMs -
        60_000,
    );

    await prisma.session.update({
      where: {
        id: session.id,
      },

      data: {
        createdAt: previousActivity,
        lastUsedAt: previousActivity,
      },
    });

    await api
      .get(accountEndpoint)
      .set(
        "Cookie",
        sessionCookie(session.token),
      )
      .expect(401);

    const response = await api
      .post(logoutEndpoint)
      .set("Origin", origin)
      .set(
        "Cookie",
        sessionCookie(session.token),
      )
      .expect(204);

    const cookies =
      response.headers["set-cookie"];

    assert.ok(cookies);

    assert.ok(
      [cookies].flat().some(
        (cookie: string) =>
          cookie.startsWith(
            `${authConfig.sessionCookieName}=;`,
          ),
      ),
    );

    const stored =
      await prisma.session.findUniqueOrThrow({
        where: {
          id: session.id,
        },
      });

    assert.equal(stored.revokedAt, null);

    assert.equal(
      stored.lastUsedAt?.getTime(),
      previousActivity.getTime(),
    );
  },
);

test(
  "AUTH-I092: disabled account logout clears the cookie without CSRF",
  async () => {
    const session = await createSession(
      disabledUserId,
    );

    const previous =
      await prisma.session.findUniqueOrThrow({
        where: {
          id: session.id,
        },
      });

    await api
      .get(accountEndpoint)
      .set(
        "Cookie",
        sessionCookie(session.token),
      )
      .expect(401);

    const response = await api
      .post(logoutEndpoint)
      .set("Origin", origin)
      .set(
        "Cookie",
        sessionCookie(session.token),
      )
      .expect(204);

    const cookies =
      response.headers["set-cookie"];

    assert.ok(cookies);

    assert.ok(
      [cookies].flat().some(
        (cookie: string) =>
          cookie.startsWith(
            `${authConfig.sessionCookieName}=;`,
          ),
      ),
    );

    const stored =
      await prisma.session.findUniqueOrThrow({
        where: {
          id: session.id,
        },
      });

    assert.equal(stored.revokedAt, null);

    assert.deepEqual(
      stored.lastUsedAt,
      previous.lastUsedAt,
    );
  },
);

test(
  "AUTH-I093: inactive session logout still rejects untrusted origins",
  async () => {
    const session = await createSession(
      disabledUserId,
    );

    const response = await api
      .post(logoutEndpoint)
      .set(
        "Origin",
        "https://untrusted.example.test",
      )
      .set(
        "Cookie",
        sessionCookie(session.token),
      )
      .expect(403);

    assert.equal(
      response.headers["cache-control"],
      "no-store",
    );

    assert.equal(
      response.headers["set-cookie"],
      undefined,
    );

    const stored =
      await prisma.session.findUniqueOrThrow({
        where: {
          id: session.id,
        },
      });

    assert.equal(stored.revokedAt, null);
  },
);

test(
  "AUTH-I094: malformed JSON responses prevent caching",
  async () => {
    const response = await api
      .post("/api/v1/auth/login")
      .set("Origin", origin)
      .set(
        "Content-Type",
        "application/json",
      )
      .send('{"email":')
      .expect(400);

    assert.equal(
      response.headers["cache-control"],
      "no-store",
    );
  },
);

test(
  "AUTH-I095: login validation failures prevent caching",
  async () => {
    const response = await api
      .post("/api/v1/auth/login")
      .set("Origin", origin)
      .send({
        email: "invalid-email",
        password: "Test-Password-2026!",
      })
      .expect(400);

    assert.equal(
      response.headers["cache-control"],
      "no-store",
    );

    assert.equal(
      response.body.error.code,
      "VALIDATION_ERROR",
    );
  },
);

test(
  "AUTH-I096: unknown API endpoints prevent caching",
  async () => {
    const response = await api
      .get("/api/v1/unknown-security-test")
      .expect(404);

    assert.equal(
      response.headers["cache-control"],
      "no-store",
    );

    assert.equal(
      response.body.error.code,
      "RESOURCE_NOT_FOUND",
    );
  },
);