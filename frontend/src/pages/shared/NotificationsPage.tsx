import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bell,
  Check,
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
import type { NotificationFilter } from "../../features/notifications/schemas/notification.schemas";
import { Button } from "../../components/ui/Button";
import { LoadingState } from "../../components/feedback/LoadingState";
import { ErrorState } from "../../components/feedback/ErrorState";
import { EmptyState } from "../../components/feedback/EmptyState";
import "../../styles/account-workspace.css";

const filters: { value: NotificationFilter; label: string }[] = [
  { value: "all", label: "All updates" },
  { value: "unread", label: "Unread" },
  { value: "read", label: "Read" },
];

function NotificationIcon({ type }: { type: string }) {
  const Icon =
    type === "CLAIM_CANCELLED" || type === "LISTING_CANCELLED"
      ? XCircle
      : type === "CLAIM_EXPIRED" || type === "PICKUP_REMINDER"
        ? Clock
        : type === "COLLECTION_CONFIRMED" || type === "CLAIM_CONFIRMED"
          ? CheckCircle
          : type === "CLAIM_CREATED"
            ? HandHeart
            : Bell;

  const tone =
    type === "CLAIM_CANCELLED" || type === "LISTING_CANCELLED" ? "danger"
      : type === "CLAIM_EXPIRED" || type === "PICKUP_REMINDER" ? "warning"
        : type === "COLLECTION_CONFIRMED" || type === "CLAIM_CONFIRMED" ? "success"
          : "brand";

  return (
    <span className="account-icon notification-icon" data-tone={tone}>
      <Icon size={24} aria-hidden="true" />
    </span>
  );
}

export function NotificationsPage() {
  const { state } = useAuth();
  const userId = state.user?.id ?? "";
  const role = state.user?.role;

  const [filter, setFilter] = useState<NotificationFilter>("all");
  const [page, setPage] = useState(1);
  const countRef = useRef<HTMLParagraphElement>(null);

  const history = useNotifications(userId, { page, limit: 15, status: filter });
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
    <section className="account-workspace notification-workspace">
      <header className="account-page-header">
        <h1 className="text-heading-1 font-bold text-content">Notifications</h1>
        <p className="text-content-secondary">Stay updated with your FoodLoop activity.</p>
      </header>

      <div className="notification-hero">
        <span className="notification-hero-icon"><Bell size={30} aria-hidden="true" /></span>
        <div className="notification-count-area">
          <p ref={countRef} tabIndex={-1} className="notification-count-label" role="status">
            {count === undefined
              ? unread.isPending ? "Checking unread count..." : "Unread count unavailable"
              : <><strong className="numeric">{count}</strong> {count === 1 ? "unread notification" : "unread notifications"}</>}
          </p>
          {unread.isError && (
            <Button variant="ghost" className="notification-count-retry" disabled={unread.isFetching} onClick={() => void unread.refetch()}>
              Retry unread count
            </Button>
          )}
        </div>
        <Button
          variant="outline"
          className="notification-mark-all"
          disabled={busy || count === undefined || count === 0}
          isLoading={markAll.isPending}
          onClick={() => {
            // The button becomes disabled and unread cards may disappear.
            countRef.current?.focus();
            markRead.reset();
            markAll.mutate(undefined);
          }}
        >
          <Check size={19} aria-hidden="true" /> Mark all as read
        </Button>
      </div>

      <div className="notification-filters" role="group" aria-label="Notification filters">
        {filters.map((item) => (
          <button
            type="button"
            key={item.value}
            className="notification-filter"
            disabled={busy}
            aria-pressed={filter === item.value}
            onClick={() => changeFilter(item.value)}
          >
            {item.label}
          </button>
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
        <ErrorState message="Unable to load notifications." onRetry={() => void history.refetch()} />
      ) : items.length === 0 ? (
        <div className="account-panel notification-empty">
          <EmptyState
            title={filter === "unread" ? "No unread notifications" : filter === "read" ? "No read notifications" : "No notifications"}
            description={filter === "unread" ? "You're all caught up." : filter === "read" ? "Notifications you've read will appear here." : "Your FoodLoop updates will appear here."}
            action={filter !== "all" ? <Button variant="outline" onClick={() => changeFilter("all")}>Show all updates</Button> : undefined}
          />
        </div>
      ) : (
        <div className="notification-list">
          {items.map((item) => {
            const isUnread = item.readAt === null;
            const claimPath =
              item.entityType === "CLAIM" && item.entityId && role
                ? `${role === "DONOR" ? ROUTES.DONOR.CLAIMS : ROUTES.RECEIVER.CLAIMS}/${encodeURIComponent(item.entityId)}`
                : undefined;

            return (
              <article key={item.id} tabIndex={-1} aria-label={item.title} className="notification-card" data-unread={isUnread}>
                <NotificationIcon type={item.type} />
                <div className="notification-body">
                  <div className="notification-title">
                    <h2>{item.title}</h2>
                    {isUnread && <span className="notification-unread">Unread</span>}
                  </div>
                  <p className="notification-message">{item.message}</p>
                  <time dateTime={item.createdAt} className="notification-time">
                    {new Date(item.createdAt).toLocaleString()}
                  </time>
                  {(claimPath || isUnread) && (
                    <div className="notification-actions">
                      {claimPath && (
                        <Link to={claimPath} className="notification-link">
                          View reservation <ArrowRight size={16} aria-hidden="true" />
                        </Link>
                      )}
                      {isUnread && (
                        <Button variant="ghost" disabled={busy} onClick={(event) => {
                          // Keep keyboard focus on a surviving element after
                          // the read action removes the button or entire card.
                          if (filter === "unread") countRef.current?.focus();
                          else event.currentTarget.closest("article")?.focus();
                          markAll.reset();
                          markRead.mutate(item.id);
                        }}>
                          <Check size={16} aria-hidden="true" /> Mark as read
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {!history.isPending && !history.isError && (page > 1 || totalPages > 1) && (
        <nav aria-label="Notification pagination" className="account-pagination">
          <Button variant="outline" disabled={busy || page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</Button>
          <span className="text-sm text-content-secondary">Page {page} of {Math.max(1, totalPages)}</span>
          <Button variant="outline" disabled={busy || page >= totalPages} onClick={() => setPage((value) => value + 1)}>Next</Button>
        </nav>
      )}
    </section>
  );
}
