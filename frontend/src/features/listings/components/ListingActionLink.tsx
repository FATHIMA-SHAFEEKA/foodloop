import { Link } from "react-router-dom";
import type { ReactNode } from "react";

export function ListingActionLink({
  to, children, primary = false,
}: {
  to: string;
  children: ReactNode;
  primary?: boolean;
}) {
  return (
    <Link
      to={to}
      className={[
        "inline-flex min-h-11 items-center justify-center rounded-control px-4 py-3 text-small font-semibold",
        primary
          ? "bg-brand text-white hover:bg-brand-hover"
          : "border border-border-strong bg-background text-content hover:bg-surface",
      ].join(" ")}
    >
      {children}
    </Link>
  );
}
