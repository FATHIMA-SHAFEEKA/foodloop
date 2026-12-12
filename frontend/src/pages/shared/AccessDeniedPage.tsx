
import { Link } from "react-router-dom";
import { ShieldWarning } from "@phosphor-icons/react";

import { ROUTES } from "../../app/route-paths";

export function AccessDeniedPage() {
  return (
    <section className="page-container flex min-h-96 flex-col items-center justify-center gap-4 py-12 text-center">
      <ShieldWarning
        size={56}
        className="text-error"
        aria-hidden="true"
      />

      <h1 className="text-heading-1">
        Access denied
      </h1>

      <p className="max-w-md text-content-secondary">
        You do not have permission to access this page.
      </p>

      <Link
        to={ROUTES.HOME}
        className="rounded-control bg-brand px-5 py-3 font-semibold text-white"
      >
        Return home
      </Link>
    </section>
  );
}
