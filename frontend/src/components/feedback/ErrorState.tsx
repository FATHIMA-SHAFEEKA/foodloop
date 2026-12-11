
import {
  WarningCircle,
} from "@phosphor-icons/react";

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = "Something went wrong",
  message,
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-card border border-border bg-background p-6 text-center"
    >
      <WarningCircle
        size={40}
        className="text-error"
        aria-hidden="true"
      />

      <h2 className="text-heading-2 text-content">
        {title}
      </h2>

      <p className="max-w-md text-small text-content-secondary">
        {message}
      </p>

      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="min-h-11 rounded-control bg-brand px-5 py-3 text-small font-semibold text-white hover:bg-brand-hover"
        >
          Try again
        </button>
      )}
    </div>
  );
}
