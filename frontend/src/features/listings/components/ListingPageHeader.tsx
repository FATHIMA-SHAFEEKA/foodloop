import type { ReactNode } from "react";

export function ListingPageHeader({
  title, description, action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-heading-1 text-content">{title}</h1>
        <p className="mt-2 text-small text-content-secondary">{description}</p>
      </div>
      {action}
    </header>
  );
}
