
import type { ReactNode } from "react";
import { Tray } from "@phosphor-icons/react";

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-border-strong bg-background p-8 text-center">
      <div className="flex size-16 items-center justify-center rounded-full bg-brand-light text-brand">
        <Tray
          size={32}
          aria-hidden="true"
        />
      </div>

      <h2 className="text-heading-2 text-content">
        {title}
      </h2>

      <p className="max-w-md text-small text-content-secondary">
        {description}
      </p>

      {action && (
        <div className="mt-2">
          {action}
        </div>
      )}
    </div>
  );
}
