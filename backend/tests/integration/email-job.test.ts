import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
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
  expireAccountEmailJobs,
  emailJobPolicy,
} = await import(
  "../../src/modules/email/email-job.repository.js"
);

after(async () => {
  await disconnectDatabase();
});

test("SEC-Q001: persistent queue lifecycle and lease ownership", async () => {
  const database = await prisma.$queryRaw<
    Array<{ databaseName: string }>
  >`SELECT DATABASE() AS databaseName`;

  assert.equal(
    database[0]?.databaseName,
    "foodloop_test",
    "Queue tests require the isolated test database.",
  );

  assert.equal(
    await prisma.accountEmailJob.count(),
    0,
    "Queue test requires an empty account email job table.",
  );

  const ids: string[] = [];

  try {
    const email = `queue-${randomUUID()}@example.test`;

    const queued = await enqueueAccountEmailJob({
      kind: "PASSWORD_RECOVERY",
      email: email.toUpperCase(),
    });

    ids.push(queued.id);

    const saved = await prisma.accountEmailJob.findUniqueOrThrow({
      where: { id: queued.id },
    });

    assert.equal(saved.status, "PENDING");
    assert.equal(saved.recipientEmail, email);
    assert.equal(saved.attempts, 0);
    assert.equal(saved.accountTokenId, null);
    assert.equal(saved.payloadCiphertext, null);

    const claims = await Promise.all([
      claimAccountEmailJob(),
      claimAccountEmailJob(),
    ]);

    assert.equal(claims.filter(Boolean).length, 1);

    const first = claims[0] ?? claims[1];

    assert.ok(first);
    assert.equal(first.id, queued.id);
    assert.equal(first.attempts, 1);

    assert.equal(
      await completeAccountEmailJob(
        first.id,
        randomUUID(),
        "DELIVERED",
      ),
      false,
    );

    const retryStarted = Date.now();

    assert.equal(
      await retryAccountEmailJob(first),
      true,
    );

    const retried = await prisma.accountEmailJob.findUniqueOrThrow({
      where: { id: first.id },
    });

    assert.equal(retried.status, "PENDING");
    assert.equal(retried.leaseToken, null);
    assert.ok(
      retried.availableAt.getTime() > retryStarted,
    );

    await prisma.accountEmailJob.update({
      where: { id: first.id },
      data: {
        availableAt: new Date(Date.now() - 1000),
      },
    });

    const second = await claimAccountEmailJob();

    assert.ok(second);
    assert.equal(second.id, first.id);
    assert.equal(second.attempts, 2);
    assert.notEqual(
      second.leaseToken,
      first.leaseToken,
    );

    // Simulate a worker crash and an abandoned lease.
    await prisma.accountEmailJob.update({
      where: { id: second.id },
      data: {
        leaseUntil: new Date(Date.now() - 1000),
      },
    });

    const recovered = await claimAccountEmailJob();

    assert.ok(recovered);
    assert.equal(recovered.id, second.id);
    assert.equal(recovered.attempts, 3);

    assert.notEqual(
      recovered.leaseToken,
      second.leaseToken,
    );

    assert.equal(
      await completeAccountEmailJob(
        second.id,
        second.leaseToken,
        "DELIVERED",
      ),
      false,
    );

    assert.equal(
      await completeAccountEmailJob(
        recovered.id,
        recovered.leaseToken,
        "DELIVERED",
      ),
      true,
    );

    const completed = await prisma.accountEmailJob.findUniqueOrThrow({
      where: { id: recovered.id },
    });

    assert.equal(completed.status, "DELIVERED");
    assert.equal(completed.recipientEmail, null);
    assert.equal(completed.leaseToken, null);
    assert.equal(completed.payloadCiphertext, null);
    assert.ok(completed.completedAt);

    // Verify expiration cannot create a deliverable job.
    const expired = await enqueueAccountEmailJob({
      kind: "PASSWORD_RECOVERY",
      email,
    });

    ids.push(expired.id);

    await prisma.accountEmailJob.update({
      where: { id: expired.id },
      data: {
        expiresAt: new Date(Date.now() - 1000),
      },
    });

    assert.equal(
      await claimAccountEmailJob(),
      null,
    );

    assert.equal(
      await expireAccountEmailJobs(),
      1,
    );

    const expiredRecord =
      await prisma.accountEmailJob.findUniqueOrThrow({
        where: { id: expired.id },
      });

    assert.equal(expiredRecord.status, "FAILED");
    assert.equal(expiredRecord.recipientEmail, null);

    // Verify the maximum attempt limit.
    const exhausted = await enqueueAccountEmailJob({
      kind: "PASSWORD_RECOVERY",
      email,
    });

    ids.push(exhausted.id);

    await prisma.accountEmailJob.update({
      where: { id: exhausted.id },
      data: {
        attempts: emailJobPolicy.maxAttempts - 1,
      },
    });

    const finalAttempt = await claimAccountEmailJob();

    assert.ok(finalAttempt);
    assert.equal(finalAttempt.id, exhausted.id);
    assert.equal(
      finalAttempt.attempts,
      emailJobPolicy.maxAttempts,
    );

    assert.equal(
      await retryAccountEmailJob(finalAttempt),
      true,
    );

    const failed =
      await prisma.accountEmailJob.findUniqueOrThrow({
        where: { id: exhausted.id },
      });

    assert.equal(failed.status, "FAILED");
    assert.equal(failed.recipientEmail, null);

  } finally {
    await prisma.accountEmailJob.deleteMany({
      where: {
        id: { in: ids },
      },
    });
  }
});
