import {
  runTransaction,
} from "../../database/transaction.js";

import {
  issueAccountToken,
  type TokenPurpose,
} from "../auth/account-token.repository.js";

import {
  hashAccountToken,
  isAccountTokenUsable,
} from "../auth/account-token.service.js";

import type {
  EmailPayloadCipher,
  EmailPayloadContext,
} from "./email-payload.crypto.js";

import type {
  EmailMessage,
} from "./email.service.js";

import {
  buildVerificationEmail,
  buildPasswordResetEmail,
  buildPasswordChangedEmail,
} from "./email.templates.js";

import {
  emailJobPolicy,
} from "./email-job.repository.js";

type PreparationResult =
  | {
      status: "READY";
      message: EmailMessage;
    }
  | {
      status: "DISCARD" | "LEASE_LOST";
    };

type JobLease = {
  id: string;
  leaseToken: string;
};

class EmailJobLeaseLost extends Error {
  constructor() {
    super("Email job lease is no longer available.");
  }
}

export async function prepareAccountEmailJob(
  lease: JobLease,
  cipher: EmailPayloadCipher,
  publicOrigin: string,
): Promise<PreparationResult> {
  try {
    return await runTransaction(
      async (tx): Promise<PreparationResult> => {
        const locked = await tx.$queryRaw<
          Array<{ id: string }>
        >`
          SELECT id
          FROM account_email_jobs
          WHERE id = ${lease.id}
          FOR UPDATE
        `;

        if (locked.length !== 1) {
          return { status: "LEASE_LOST" };
        }

        const job = await tx.accountEmailJob.findUnique({
          where: { id: lease.id },
        });

        const initialTime = new Date();

        if (
          !job ||
          job.status !== "PROCESSING" ||
          job.leaseToken !== lease.leaseToken ||
          !job.leaseUntil ||
          job.leaseUntil <= initialTime ||
          job.expiresAt <= initialTime
        ) {
          return { status: "LEASE_LOST" };
        }

        const recipient = job.recipientEmail;

        if (!recipient) {
          return { status: "DISCARD" };
        }

        if (job.kind === "PASSWORD_CHANGED") {
          return {
            status: "READY",
            message: buildPasswordChangedEmail(recipient),
          };
        }

        if (
          job.kind === "EMAIL_VERIFICATION" &&
          !job.userId
        ) {
          return { status: "DISCARD" };
        }

        const users = job.userId
          ? await tx.$queryRaw<Array<{ id: string }>>`
              SELECT id
              FROM users
              WHERE id = ${job.userId}
              FOR UPDATE
            `
          : await tx.$queryRaw<Array<{ id: string }>>`
              SELECT id
              FROM users
              WHERE email = ${recipient}
              FOR UPDATE
            `;

        const userId = users[0]?.id;

        if (!userId) {
          return { status: "DISCARD" };
        }

        const account = await tx.user.findUnique({
          where: { id: userId },
          select: {
            id: true,
            email: true,
            accountStatus: true,
            emailVerifiedAt: true,
            createdAt: true,
            updatedAt: true,
          },
        });

        if (
          !account ||
          account.accountStatus !== "ACTIVE" ||
          account.email.trim().toLowerCase() !== recipient ||
          account.createdAt > job.createdAt
        ) {
          return { status: "DISCARD" };
        }

        if (
          job.kind === "EMAIL_VERIFICATION" &&
          account.emailVerifiedAt !== null
        ) {
          return { status: "DISCARD" };
        }

        // Conservatively discard an unprepared recovery
        // request if the account changed after enqueueing.
        if (
          job.kind === "PASSWORD_RECOVERY" &&
          job.accountTokenId === null &&
          account.updatedAt > job.createdAt
        ) {
          return { status: "DISCARD" };
        }

        const purpose: TokenPurpose =
          job.kind === "EMAIL_VERIFICATION"
            ? "EMAIL_VERIFICATION"
            : "PASSWORD_RESET";

        let token: string;

        if (job.accountTokenId) {
          // Delivery retry: reuse the original token.

          if (
            !job.payloadCiphertext ||
            !job.payloadKeyVersion ||
            job.userId !== account.id
          ) {
            throw new Error(
              "Incomplete encrypted email job.",
            );
          }

          const record = await tx.accountToken.findUnique({
            where: {
              id: job.accountTokenId,
            },
          });

          if (
            !record ||
            record.userId !== account.id ||
            record.purpose !== purpose ||
            !isAccountTokenUsable(record, new Date())
          ) {
            return { status: "DISCARD" };
          }

          const context: EmailPayloadContext = {
            jobId: job.id,
            accountTokenId: record.id,
            userId: account.id,
            recipientEmail: recipient,
            purpose,
          };

          token = cipher.decrypt(
            job.payloadCiphertext,
            context,
            job.payloadKeyVersion,
          );

          if (
            hashAccountToken(token) !== record.tokenHash
          ) {
            throw new Error(
              "Encrypted email token integrity check failed.",
            );
          }
        } else {
          // First delivery: issue and encrypt in one transaction.

          if (
            job.payloadCiphertext !== null ||
            job.payloadKeyVersion !== null
          ) {
            throw new Error(
              "Inconsistent encrypted email job.",
            );
          }

          const issued = await issueAccountToken(
            account.id,
            purpose,
            tx,
          );

          if (!issued) {
            return { status: "DISCARD" };
          }

          const context: EmailPayloadContext = {
            jobId: job.id,
            accountTokenId: issued.id,
            userId: account.id,
            recipientEmail: recipient,
            purpose,
          };

          const encrypted = cipher.encrypt(
            issued.token,
            context,
          );

          const now = new Date();

          const stored = await tx.accountEmailJob.updateMany({
            where: {
              id: job.id,
              status: "PROCESSING",
              leaseToken: lease.leaseToken,
              leaseUntil: { gt: now },
              expiresAt: { gt: now },
              accountTokenId: null,
            },
            data: {
              userId: account.id,
              accountTokenId: issued.id,
              payloadCiphertext: encrypted,
              payloadKeyVersion: cipher.keyVersion,

              leaseUntil: new Date(
                Math.min(
                  now.getTime() +
                    emailJobPolicy.leaseDurationMs,
                  job.expiresAt.getTime(),
                ),
              ),
            },
          });

          if (stored.count !== 1) {
            throw new EmailJobLeaseLost();
          }

          token = issued.token;
        }

        // Recheck ownership immediately before returning
        // the message to the future delivery worker.
        const now = new Date();

        const renewed = await tx.accountEmailJob.updateMany({
          where: {
            id: job.id,
            status: "PROCESSING",
            leaseToken: lease.leaseToken,
            leaseUntil: { gt: now },
            expiresAt: { gt: now },
          },
          data: {
            leaseUntil: new Date(
              Math.min(
                now.getTime() +
                  emailJobPolicy.leaseDurationMs,
                job.expiresAt.getTime(),
              ),
            ),
          },
        });

        if (renewed.count !== 1) {
          throw new EmailJobLeaseLost();
        }

        const message =
          purpose === "EMAIL_VERIFICATION"
            ? buildVerificationEmail(
                recipient,
                token,
                publicOrigin,
              )
            : buildPasswordResetEmail(
                recipient,
                token,
                publicOrigin,
              );

        return {
          status: "READY",
          message,
        };
      },
    );
  } catch (error) {
    if (error instanceof EmailJobLeaseLost) {
      return { status: "LEASE_LOST" };
    }

    throw error;
  }
}
