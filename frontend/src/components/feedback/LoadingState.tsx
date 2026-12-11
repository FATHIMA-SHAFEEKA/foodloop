
interface LoadingStateProps {
  message?: string;
}

export function LoadingState({
  message = "Loading...",
}: LoadingStateProps) {
  return (
    <div
      role="status"
      className="flex min-h-48 flex-col items-center justify-center gap-4 p-6"
    >
      <span
        aria-hidden="true"
        className="size-8 animate-spin rounded-full border-4 border-brand-light border-t-brand"
      />

      <p className="text-small text-content-secondary">
        {message}
      </p>
    </div>
  );
}
