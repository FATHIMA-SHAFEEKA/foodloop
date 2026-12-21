import { processPickupReminders } from "./pickup-reminder.service.js";
import { prisma } from "../../database/prisma.js";

import {
  processClaimNotification,
} from "./notification-projector.service.js";

type EventCursor = {
  id: string;
  createdAt: Date;
};

export type NotificationBatchResult = {
  scanned: number;
  delivered: number;
  failed: number;
};

export function createNotificationWorker(options: {
  intervalMs?: number;
  batchSize?: number;
  onResult?: (result: NotificationBatchResult) => void;
  onError?: (error: unknown) => void;
} = {}) {
  const intervalMs = options.intervalMs ?? 15000;
  const batchSize = options.batchSize ?? 50;

  if (
    !Number.isSafeInteger(intervalMs) ||
    intervalMs < 1000 ||
    intervalMs > 2147483647
  ) {
    throw new RangeError("Invalid notification interval.");
  }

  if (
    !Number.isSafeInteger(batchSize) ||
    batchSize < 1 ||
    batchSize > 100
  ) {
    throw new RangeError("Invalid notification batch size.");
  }

  let cursor: EventCursor | undefined;
  let running = false;

  let timer: ReturnType<typeof setTimeout> | undefined;
  let inFlight: Promise<void> | undefined;

  function reportError(error: unknown): void {
    try {
      options.onError?.(error);
    } catch {
      // Reporting failures must not stop processing.
    }
  }

  async function processBatch(): Promise<NotificationBatchResult> {
    const events = await prisma.$queryRaw<
      Array<{
        id: string;
        action: string;
        entityId: string;
        createdAt: Date;
      }>
    >`
      SELECT
        a.id,
        a.action,
        a.entity_id AS entityId,
        a.created_at AS createdAt
      FROM audit_logs a
      LEFT JOIN notification_event_receipts r
        ON r.event_id = a.id
      WHERE r.event_id IS NULL
        AND a.entity_type = 'CLAIM'
        AND a.entity_id IS NOT NULL
        AND a.action IN (
          'CLAIM_CREATED',
          'CLAIM_CANCELLED',
          'CLAIM_EXPIRED',
          'COLLECTION_CONFIRMED'
        )
        AND (
          ${cursor?.id ?? null} IS NULL
          OR a.created_at > ${cursor?.createdAt ?? null}
          OR (
            a.created_at = ${cursor?.createdAt ?? null}
            AND a.id > ${cursor?.id ?? null}
          )
        )
      ORDER BY a.created_at ASC, a.id ASC
      LIMIT ${batchSize}
    `;

    const result: NotificationBatchResult = {
      scanned: events.length,
      delivered: 0,
      failed: 0,
    };

    for (const event of events) {
      if (!event.entityId) {
        continue;
      }

      try {
        result.delivered += await processClaimNotification({
          id: event.id,
          action: event.action,
          entityId: event.entityId,
          createdAt: event.createdAt,
        });

        await prisma.notificationEventReceipt.createMany({
          data: [
            {
              eventId: event.id,
            },
          ],
          skipDuplicates: true,
        });
      } catch (error) {
        result.failed += 1;
        reportError(error);
      }
    }

    const lastEvent = events.at(-1);

    cursor =
      events.length === batchSize && lastEvent
        ? {
            id: lastEvent.id,
            createdAt: lastEvent.createdAt,
          }
        : undefined;

    return result;
  }

  function scheduleNext(): void {
    if (!running) {
      return;
    }

    timer = setTimeout(() => {
      timer = undefined;
      void run();
    }, intervalMs);

    timer.unref();
  }

  function run(): Promise<void> {
    if (inFlight) {
      return inFlight;
    }

    inFlight = Promise.resolve()
      .then(async () => {
        const result: NotificationBatchResult = {
          scanned: 0,
          delivered: 0,
          failed: 0,
        };

        try {
          const events = await processBatch();

          result.scanned += events.scanned;
          result.delivered += events.delivered;
          result.failed += events.failed;
        } catch (error) {
          result.failed += 1;
          reportError(error);
        }

        try {
          const reminders = await processPickupReminders(
            new Date(),
            batchSize,
          );

          result.scanned += reminders.scanned;
          result.delivered += reminders.delivered;
          result.failed += reminders.failed;
        } catch (error) {
          result.failed += 1;
          reportError(error);
        }

        options.onResult?.(result);
      })
      .catch(reportError)
      .finally(() => {
        inFlight = undefined;
        scheduleNext();
      });

    return inFlight;
  }

  function start(): void {
    if (running || inFlight) {
      return;
    }

    running = true;
    void run();
  }

  async function stop(): Promise<void> {
    running = false;

    if (timer) {
      clearTimeout(timer);
      timer = undefined;
    }

    await inFlight;
  }

  return {
    start,
    stop,
    isRunning: () => running,
    isProcessing: () => Boolean(inFlight),
  };
}
