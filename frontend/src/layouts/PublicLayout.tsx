
import {
  Link,
  Outlet,
} from "react-router-dom";

import { SkipLink } from "../components/accessibility/SkipLink";
import { useMainNavigation } from "../components/accessibility/route-accessibility";

import { Brand } from "../components/ui/Brand";
import { ROUTES } from "../app/route-paths";

export function PublicLayout() {
  const mainRef = useMainNavigation();

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SkipLink className="workspace-skip-link" />

      <header className="border-b border-border bg-background">
        <div className="page-container flex min-h-18 flex-wrap items-center justify-between gap-x-2 gap-y-1 py-3 max-[359px]:px-3 sm:gap-3 sm:py-4">
          <Brand />

          <nav
            aria-label="Public navigation"
            className="flex shrink-0 items-center gap-1 whitespace-nowrap sm:gap-4"
          >
            <Link
              to={ROUTES.LOGIN}
              className="inline-flex min-h-11 min-w-11 items-center justify-center px-1 text-small font-semibold text-content hover:text-brand max-[359px]:text-[13px] sm:px-2"
            >
              Sign in
            </Link>

            <Link
              to={ROUTES.REGISTER}
              className="inline-flex min-h-11 items-center justify-center rounded-control bg-brand px-3 text-small font-semibold text-white hover:bg-brand-hover max-[359px]:px-2.5 max-[359px]:text-[13px] sm:px-5"
            >
              Get started
            </Link>
          </nav>
        </div>
      </header>

      <main
        id="main-content"
        ref={mainRef}
        tabIndex={-1}
        className="flex flex-1 flex-col"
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
