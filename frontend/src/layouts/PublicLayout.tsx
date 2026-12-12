
import {
  Link,
  Outlet,
} from "react-router-dom";

import { Brand } from "../components/ui/Brand";
import { ROUTES } from "../app/route-paths";

export function PublicLayout() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-4"
      >
        Skip to content
      </a>

      <header className="border-b border-border bg-background">
        <div className="page-container flex min-h-18 flex-wrap items-center justify-between gap-3 py-3">
          <Brand />

          <nav
            aria-label="Public navigation"
            className="flex items-center gap-2 sm:gap-4"
          >
            <Link
              to={ROUTES.LOGIN}
              className="inline-flex min-h-11 items-center px-2 text-small font-semibold text-content hover:text-brand"
            >
              Sign in
            </Link>

            <Link
              to={ROUTES.REGISTER}
              className="inline-flex min-h-11 items-center rounded-control bg-brand px-4 text-small font-semibold text-white hover:bg-brand-hover"
            >
              Get started
            </Link>
          </nav>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1"
      >
        <Outlet />
      </main>

      <footer className="border-t border-border bg-surface">
        <div className="page-container flex flex-col gap-3 py-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-small text-content-secondary">
            © {new Date().getFullYear()} FoodLoop.
          </p>

          <p className="text-caption text-content-secondary">
            Share food. Reduce waste. Support communities.
          </p>
        </div>
      </footer>
    </div>
  );
}
