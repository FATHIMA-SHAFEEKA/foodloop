import type { Prisma } from "../generated/prisma/client.js";

import type {
  TransactionClient,
} from "../database/transaction.js";

export type AuditEvent = {
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  requestId?: string | undefined;
  metadata?: Prisma.InputJsonObject | undefined;
};

export async function recordAuditEvent(
  tx: TransactionClient,
  event: AuditEvent,
): Promise<void> {
  await tx.auditLog.create({
    data: {
      actorId: event.actorId,
      action: event.action,
      entityType: event.entityType,
      entityId: event.entityId,
      requestId: event.requestId ?? null,
      ...(event.metadata
        ? { metadata: event.metadata }
        : {}),
    },
  });
}
