import assert from "node:assert/strict";
import {
  randomBytes,
  randomUUID,
} from "node:crypto";

import { after, test } from "node:test";
import { config } from "dotenv";

config({
  path: ".env.test",
  override: true,
});

process.env.NODE_ENV = "test";

const {
  prisma,
  disconnectDatabase,
} = await import("../../src/database/prisma.js");

const {
  enqueueAccountEmailJob,
  claimAccountEmailJob,
  completeAccountEmailJob,
  retryAccountEmailJob,
} = await import(
  "../../src/modules/email/email-job.repository.js"
);

const {
  createEmailPayloadCipher,
} = await import(
  "../../src/modules/email/email-payload.crypto.js"
);

const {
  prepareAccountEmailJob,
} = await import(
  "../../src/modules/email/email-job-preparation.service.js"
);

const {
  hashAccountToken,
} = await import(
  "../../src/modules/auth/account-token.service.js"
);

const {
  hashPassword,
} = await import(
  "../../src/modules/auth/password.service.js"
);

after(async () => {
  await disconnectDatabase();
});

test("SEC-Q002: atomic encrypted token issuance and retry", async () => {
  const database = await prisma.$queryRaw<
    Array<{ databaseName: string }>
  >`SELECT DATABASE() AS databaseName`;

  assert.equal(
    database[0]?.databaseName,
    "foodloop_test",
  );

  assert.equal(
    await prisma.accountEmailJob.count(),
    0,
  );

  const cipher = createEmailPayloadCipher(
    randomBytes(32).toString("hex"),
  );

  const origin = "https://foodloop.example.test";

  const email =
    `queue-${randomUUID()}@example.test`;

  const account = await prisma.user.create({
    data: {
      email,
      passwordHash: await hashPassword(
        "QueueFixturePassword!123",
      ),
      role: "RECEIVER",
    },
    select: {
      id: true,
    },
  });

  const ids: string[] = [];

  try {
    const queued = await enqueueAccountEmailJob({
      kind: "PASSWORD_RECOVERY",
      email,
    });

    ids.push(queued.id);

    const job = await claimAccountEmailJob();

    assert.ok(job);
    assert.equal(job.id, queued.id);

    // Simulate an encryption failure after token creation.
    const failingCipher = {
      ...cipher,
      encrypt: () => {
        throw new Error("Simulated encryption failure.");
      },
    };

    await assert.rejects(
      prepareAccountEmailJob(
        job,
        failingCipher,
        origin,
      ),
    );

    assert.equal(
      await prisma.accountToken.count({
        where: {
          userId: account.id,
          purpose: "PASSWORD_RESET",
        },
      }),
      0,
    );

    const rolledBack =
      await prisma.accountEmailJob.findUniqueOrThrow({
        where: { id: job.id },
      });

    assert.equal(rolledBack.accountTokenId, null);
    assert.equal(rolledBack.payloadCiphertext, null);

    const first = await prepareAccountEmailJob(
      job,
      cipher,
      origin,
    );

    if (first.status !== "READY") {
      throw new Error("Expected a prepared email.");
    }

    const prepared =
      await prisma.accountEmailJob.findUniqueOrThrow({
        where: { id: job.id },
      });

    assert.ok(prepared.accountTokenId);
    assert.ok(prepared.payloadCiphertext);
    assert.ok(prepared.payloadKeyVersion);

    const record =
      await prisma.accountToken.findUniqueOrThrow({
        where: {
          id: prepared.accountTokenId,
        },
      });

    const token = cipher.decrypt(
      prepared.payloadCiphertext,
      {
        jobId: prepared.id,
        accountTokenId: record.id,
        userId: account.id,
        recipientEmail: email,
        purpose: "PASSWORD_RESET",
      },
      prepared.payloadKeyVersion,
    );

    assert.equal(
      hashAccountToken(token),
      record.tokenHash,
    );

    assert.equal(
      first.message.text.includes(token),
      true,
    );

    assert.equal(
      Buffer.from(
        prepared.payloadCiphertext,
      ).includes(Buffer.from(token)),
      false,
    );

    // Simulate a failed delivery followed by retry.
    assert.equal(
      await retryAccountEmailJob(job),
      true,
    );

    await prisma.accountEmailJob.update({
      where: { id: job.id },
      data: {
        availableAt: new Date(Date.now() - 1000),
      },
    });

    const retried = await claimAccountEmailJob();

    assert.ok(retried);

    const second = await prepareAccountEmailJob(
      retried,
      cipher,
      origin,
    );

    if (second.status !== "READY") {
      throw new Error("Expected a prepared retry.");
    }

    assert.equal(
      second.message.text,
      first.message.text,
    );

    assert.equal(
      await prisma.accountToken.count({
        where: {
          userId: account.id,
          purpose: "PASSWORD_RESET",
        },
      }),
      1,
    );

    // An invalidated account token cannot be delivered
    // by a later preparation attempt.
    await prisma.accountToken.update({
      where: {
        id: record.id,
      },
      data: {
        invalidatedAt: new Date(),
      },
    });

    const invalidated =
      await prepareAccountEmailJob(
        retried,
        cipher,
        origin,
      );

    assert.equal(
      invalidated.status,
      "DISCARD",
    );

    assert.equal(
      await completeAccountEmailJob(
        retried.id,
        retried.leaseToken,
        "DISCARDED",
      ),
      true,
    );

    // Recovery requests for an unknown account cannot
    // produce an account token or a deliverable message.
    const unknown = await enqueueAccountEmailJob({
      kind: "PASSWORD_RECOVERY",
      email: `unknown-${randomUUID()}@example.test`,
    });

    ids.push(unknown.id);

    const unknownJob = await claimAccountEmailJob();

    assert.ok(unknownJob);
    assert.equal(unknownJob.id, unknown.id);

    const unknownResult =
      await prepareAccountEmailJob(
        unknownJob,
        cipher,
        origin,
      );

    assert.equal(
      unknownResult.status,
      "DISCARD",
    );

    assert.equal(
      await completeAccountEmailJob(
        unknownJob.id,
        unknownJob.leaseToken,
        "DISCARDED",
      ),
      true,
    );

  } finally {
    await prisma.accountEmailJob.deleteMany({
      where: {
        id: { in: ids },
      },
    });

    await prisma.user.delete({
      where: {
        id: account.id,
      },
    });
  }
});

test("SEC-Q006: stale recovery cannot issue a new password reset token", async () => {
  const database = await prisma.$queryRaw<
    Array<{ databaseName: string }>
  >`SELECT DATABASE() AS databaseName`;

  assert.equal(
    database[0]?.databaseName,
    "foodloop_test",
  );

  assert.equal(
    await prisma.accountEmailJob.count(),
    0,
  );

  const cipher = createEmailPayloadCipher(
    randomBytes(32).toString("hex"),
  );

  const email =
    `stale-recovery-${randomUUID()}@example.test`;

  const account = await prisma.user.create({
    data: {
      email,
      passwordHash: await hashPassword(
        "OriginalFixturePassword!123",
      ),
      role: "RECEIVER",
    },

    select: {
      id: true,
    },
  });

  const ids: string[] = [];

  try {
    const queued = await enqueueAccountEmailJob({
      kind: "PASSWORD_RECOVERY",
      email,
    });

    ids.push(queued.id);

    const originalJob =
      await prisma.accountEmailJob.findUniqueOrThrow({
        where: { id: queued.id },
      });

    const changedAt = new Date(
      originalJob.createdAt.getTime() + 1000,
    );

    await prisma.user.update({
      where: {
        id: account.id,
      },
      data: {
        passwordHash: await hashPassword(
          "UpdatedFixturePassword!456",
        ),
        updatedAt: changedAt,
      },
    });

    const job = await claimAccountEmailJob();

    assert.ok(job);
    assert.equal(job.id, queued.id);

    const result = await prepareAccountEmailJob(
      job,
      cipher,
      "https://foodloop.example.test",
    );

    assert.equal(result.status, "DISCARD");

    assert.equal(
      await prisma.accountToken.count({
        where: {
          userId: account.id,
          purpose: "PASSWORD_RESET",
        },
      }),
      0,
    );

    assert.equal(
      await completeAccountEmailJob(
        job.id,
        job.leaseToken,
        "DISCARDED",
      ),
      true,
    );

    const discarded =
      await prisma.accountEmailJob.findUniqueOrThrow({
        where: { id: job.id },
      });

    assert.equal(discarded.status, "DISCARDED");
    assert.equal(discarded.accountTokenId, null);
    assert.equal(discarded.payloadCiphertext, null);
  } finally {
    await prisma.accountEmailJob.deleteMany({
      where: {
        id: { in: ids },
      },
    });

    await prisma.user.delete({
      where: {
        id: account.id,
      },
    });
  }
});
