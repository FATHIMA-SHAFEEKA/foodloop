import { useState } from "react";
import { Link } from "react-router-dom";

import {
  Bell,
  CheckCircle,
  Clock,
  HandHeart,
  XCircle,
} from "@phosphor-icons/react";

import { ROUTES } from "../../app/route-paths";
import { useAuth } from "../../features/auth/hooks/useAuth";

import {
  useNotifications,
  useUnreadCount,
  useMarkNotificationRead,
  useMarkAllNotificationsRead,
} from "../../features/notifications/hooks/useNotifications";

import type {
  NotificationFilter,
} from "../../features/notifications/schemas/notification.schemas";

import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { LoadingState } from "../../components/feedback/LoadingState";
import { ErrorState } from "../../components/feedback/ErrorState";
import { EmptyState } from "../../components/feedback/EmptyState";

const filters: {
  value: NotificationFilter;
  label: string;
}[] = [
  { value: "all", label: "All updates" },
  { value: "unread", label: "Unread" },
  { value: "read", label: "Read" },
];

function NotificationIcon({ type }: { type: string }) {
  const Icon =
    type === "CLAIM_CANCELLED"
      ? XCircle
      : type === "CLAIM_EXPIRED" ||
          type === "PICKUP_REMINDER"
        ? Clock
        : type === "COLLECTION_CONFIRMED" ||
            type === "CLAIM_CONFIRMED"
          ? CheckCircle
          : type === "CLAIM_CREATED"
            ? HandHeart
            : Bell;

  return (
    <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand">
      <Icon size={23} aria-hidden="true" />
    </div>
  );
}

export function NotificationsPage() {
  const { state } = useAuth();

  const userId = state.user?.id ?? "";
  const role = state.user?.role;

  const [filter, setFilter] =
    useState<NotificationFilter>("all");

  const [page, setPage] = useState(1);

  const history = useNotifications(userId, {
    page,
    limit: 15,
    status: filter,
  });

  const unread = useUnreadCount(userId);
  const markRead = useMarkNotificationRead(userId);
  const markAll = useMarkAllNotificationsRead(userId);

  const busy = markRead.isPending || markAll.isPending;

  const count = unread.isError ? undefined : unread.data?.unreadCount;
  const items = history.data?.data ?? [];
  const totalPages = history.data?.meta.totalPages ?? 0;

  function changeFilter(value: NotificationFilter) {
    setFilter(value);
    setPage(1);
    markRead.reset();
    markAll.reset();
  }

  return (
    <section className="mx-auto max-w-4xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-heading-1 font-bold text-content">
            Notifications
          </h1>

          <p className="mt-2 text-content-secondary">
            Stay updated with your FoodLoop activity.
          </p>

          <p
            className="mt-2 text-sm font-medium text-brand"
            aria-live="polite"
          >
            {count === undefined
              ? "Unread count unavailable"
              : `${count} unread notifications`}
          </p>
        </div>

        <Button
          variant="outline"
          disabled={busy || count === undefined || count === 0}
          isLoading={markAll.isPending}
          onClick={() => {
            markRead.reset();
            markAll.mutate(undefined);
          }}
        >
          Mark all as read
        </Button>
      </header>

      <div
        className="flex flex-wrap gap-2"
        aria-label="Notification filters"
      >
        {filters.map((item) => (
          <Button
            key={item.value}
            variant={filter === item.value ? "primary" : "outline"}
            disabled={busy}
            aria-pressed={filter === item.value}
            onClick={() => changeFilter(item.value)}
          >
            {item.label}
          </Button>
        ))}
      </div>

      {(markRead.isError || markAll.isError) && (
        <p role="alert" className="rounded-lg border border-error p-3 text-sm text-error">
          Unable to update notifications. Please try again.
        </p>
      )}

      {history.isPending ? (
        <LoadingState message="Loading notifications..." />
      ) : history.isError ? (
        <ErrorState
          message="Unable to load notifications."
          onRetry={() => void history.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No notifications"
          description="Your FoodLoop updates will appear here."
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const isUnread = item.readAt === null;

            const claimPath =
              item.entityType === "CLAIM" && item.entityId
                ? `${
                    role === "DONOR"
                      ? ROUTES.DONOR.CLAIMS
                      : ROUTES.RECEIVER.CLAIMS
                  }/${encodeURIComponent(item.entityId)}`
                : undefined;

            return (
              <Card
                key={item.id}
                className={`p-4 sm:p-5 ${
                  isUnread ? "border-brand/30 bg-brand-light/30" : ""
                }`}
              >
                <div className="flex items-start gap-3">
                  <NotificationIcon type={item.type} />

                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="break-words font-semibold text-content">
                        {item.title}
                      </h2>

                      {isUnread && (
                        <span className="shrink-0 rounded-full bg-brand-light px-2 py-1 text-xs font-medium text-brand">
                          Unread
                        </span>
                      )}
                    </div>

                    <p className="break-words text-sm text-content-secondary">
                      {item.message}
                    </p>

                    <time
                      dateTime={item.createdAt}
                      className="block text-xs text-content-tertiary"
                    >
                      {new Date(item.createdAt).toLocaleString()}
                    </time>

                    <div className="flex flex-wrap items-center gap-3">
                      {claimPath && (
                        <Link
                          to={claimPath}
                          className="text-sm font-semibold text-brand hover:underline"
                        >
                          View reservation
                        </Link>
                      )}

                      {isUnread && (
                        <Button
                          variant="ghost"
                          disabled={busy}
                          onClick={() => {
                            markAll.reset();
                            markRead.mutate(item.id);
                          }}
                        >
                          Mark as read
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {!history.isPending && !history.isError &&
        (page > 1 || totalPages > 1) && (
          <nav
            aria-label="Notification pagination"
            className="flex flex-wrap items-center justify-between gap-3"
          >
            <Button
              variant="outline"
              disabled={busy || page <= 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
            >
              Previous
            </Button>

            <span className="text-sm text-content-secondary">
              Page {page} of {Math.max(1, totalPages)}
            </span>

            <Button
              variant="outline"
              disabled={busy || page >= totalPages}
              onClick={() => setPage((value) => value + 1)}
            >
              Next
            </Button>
          </nav>
        )}
    </section>
  );
}
