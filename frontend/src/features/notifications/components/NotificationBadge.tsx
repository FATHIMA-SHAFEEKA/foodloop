import { useAuth } from "../../auth/hooks/useAuth";
import { useUnreadCount } from "../hooks/useNotifications";

export function NotificationBadge() {
  const { state } = useAuth();

  const query = useUnreadCount(state.user?.id ?? "");
  const count = query.data?.unreadCount ?? 0;

  if (query.isError || count === 0) {
    return null;
  }

  return (
    <span
      aria-label={`${count} unread notifications`}
      className="inline-flex min-w-5 items-center justify-center rounded-full bg-brand px-1.5 py-0.5 text-xs font-semibold text-white"
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}
