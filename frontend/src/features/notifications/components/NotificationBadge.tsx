interface NotificationBadgeProps {
  count: number;
}

export function NotificationBadge({ count }: NotificationBadgeProps) {
  if (count <= 0) {
    return null;
  }

  return (
    <span
      aria-hidden="true"
      className="numeric inline-flex min-h-5 min-w-5 shrink-0 items-center justify-center rounded-full border-2 border-background bg-brand px-1 text-[10px] leading-4 font-bold text-white"
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}
