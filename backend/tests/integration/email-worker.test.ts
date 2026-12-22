import assert from "node:assert/strict";

import {
  randomBytes,
  randomUUID,
} from "node:crypto";

import {
  after,
  test,
} from "node:test";

import { config } from "dotenv";

import type {
  EmailMessage,
} from "../../src/modules/email/email.service.js";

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
} = await import(
  "../../src/modules/email/email-job.repository.js"
);

const {
  createEmailPayloadCipher,
} = await import(
  "../../src/modules/email/email-payload.crypto.js"
);

const {
  createAccountEmailWorker,
  processAccountEmailBatch,
} = await import(
  "../../src/modules/email/email.worker.js"
);

const {
  hashPassword,
} = await import(
  "../../src/modules/auth/password.service.js"
);

after(async () => {
  await disconnectDatabase();
});

async function waitFor(
  check: () => boolean | Promise<boolean>,
): Promise<void> {
  const deadline = Date.now() + 15_000;

  while (Date.now() < deadline) {
    if (await check()) {
      return;
    }

    await new Promise(
      (resolve) => setTimeout(resolve, 100),
    );
  }

  throw new Error("Email worker verification timed out.");
}

test("SEC-Q003: worker delivery, retry, restart and retention", async () => {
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

  const email =
    `worker-${randomUUID()}@example.test`;

  const account = await prisma.user.create({
    data: {
      email,
      passwordHash: await hashPassword(
        "WorkerFixturePassword!123",
      ),
      role: "RECEIVER",
    },
    select: {
      id: true,
    },
  });

  const ids: string[] = [];
  const attempted: EmailMessage[] = [];
  const delivered: EmailMessage[] = [];

  let failNext = true;

  const cipher = createEmailPayloadCipher(
    randomBytes(32).toString("hex"),
  );

  const options = {
    cipher,
    publicOrigin: "https://foodloop.example.test",
    batchSize: 1,

    transport: {
      async send(message: EmailMessage): Promise<void> {
        attempted.push({ ...message });

        if (failNext) {
          failNext = false;

          throw new Error(
            "Simulated transient transport failure.",
          );
        }

        delivered.push({ ...message });
      },
    },
  };

  let errors = 0;
  let reports = 0;

  const worker = createAccountEmailWorker({
    ...options,
    intervalMs: 1000,

    onError: () => {
      errors += 1;
    },

    onResult: () => {
      reports += 1;
    },
  });

  try {
    const recovery = await enqueueAccountEmailJob({
      kind: "PASSWORD_RECOVERY",
      email,
    });

    ids.push(recovery.id);

    const first = await processAccountEmailBatch(
      options,
    );

    assert.equal(first.scanned, 1);
    assert.equal(first.failed, 1);
    assert.equal(first.delivered, 0);

    const pending =
      await prisma.accountEmailJob.findUniqueOrThrow({
        where: { id: recovery.id },
      });

    assert.equal(pending.status, "PENDING");
    assert.ok(pending.payloadCiphertext);
    assert.ok(pending.accountTokenId);

    // Make the scheduled retry immediately eligible
    // without waiting through the normal backoff.
    await prisma.accountEmailJob.update({
      where: { id: recovery.id },
      data: {
        availableAt: new Date(Date.now() - 1000),
      },
    });

    const second = await processAccountEmailBatch(
      options,
    );

    assert.equal(second.delivered, 1);
    assert.equal(attempted.length, 2);
    assert.equal(delivered.length, 1);

    assert.equal(
      attempted[0]?.text,
      attempted[1]?.text,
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

    const recovered =
      await prisma.accountEmailJob.findUniqueOrThrow({
        where: { id: recovery.id },
      });

    assert.equal(recovered.status, "DELIVERED");
    assert.equal(recovered.recipientEmail, null);
    assert.equal(recovered.payloadCiphertext, null);

    // An unknown account must not receive an email.
    const unknown = await enqueueAccountEmailJob({
      kind: "PASSWORD_RECOVERY",
      email: `unknown-${randomUUID()}@example.test`,
    });

    ids.push(unknown.id);

    const discarded =
      await processAccountEmailBatch(options);

    assert.equal(discarded.discarded, 1);
    assert.equal(delivered.length, 1);

    // Verification email delivery.
    const verification = await enqueueAccountEmailJob({
      kind: "EMAIL_VERIFICATION",
      email,
      userId: account.id,
    });

    ids.push(verification.id);

    const verified =
      await processAccountEmailBatch(options);

    assert.equal(verified.delivered, 1);
    assert.equal(delivered.length, 2);

    assert.equal(
      await prisma.accountToken.count({
        where: {
          userId: account.id,
          purpose: "EMAIL_VERIFICATION",
        },
      }),
      1,
    );

    // Test the actual background scheduler.
    const notice = await enqueueAccountEmailJob({
      kind: "PASSWORD_CHANGED",
      email,
      userId: account.id,
    });

    ids.push(notice.id);

    worker.start();
    worker.start();

    await waitFor(async () => {
      const record =
        await prisma.accountEmailJob.findUnique({
          where: { id: notice.id },
          select: { status: true },
        });

      return record?.status === "DELIVERED";
    });

    await worker.stop();

    assert.equal(worker.isRunning(), false);
    assert.equal(worker.isProcessing(), false);
    assert.equal(delivered.length, 3);
    assert.equal(errors, 0);

    // Restarting cannot resend a completed job.
    const previousReports = reports;

    worker.start();

    await waitFor(
      () => reports > previousReports,
    );

    await worker.stop();

    assert.equal(delivered.length, 3);
    assert.equal(worker.isProcessing(), false);

    // Verify retention cleanup for completed records.
    await prisma.accountEmailJob.update({
      where: { id: recovery.id },
      data: {
        completedAt: new Date(
          Date.now() - 8 * 24 * 60 * 60_000,
        ),
      },
    });

    const cleanup =
      await processAccountEmailBatch(options);

    assert.equal(cleanup.purged, 1);

    assert.equal(
      await prisma.accountEmailJob.findUnique({
        where: { id: recovery.id },
      }),
      null,
    );
  } finally {
    await worker.stop();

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
