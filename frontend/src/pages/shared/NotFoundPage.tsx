
import { Link } from "react-router-dom";

import { ROUTES } from "../../app/route-paths";

export function NotFoundPage() {
  return (
    <section className="page-container flex min-h-96 flex-col items-center justify-center gap-4 py-12 text-center">
      <p className="numeric text-6xl font-bold text-brand">
        404
      </p>

      <h1 className="text-heading-1">
        Page not found
      </h1>

      <p className="max-w-md text-content-secondary">
        The page you requested does not exist
        or may have been moved.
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
