import { ROUTES } from "../app/route-paths";
import { NotificationBadge } from "../features/notifications/components/NotificationBadge";


import {
  NavLink,
  Outlet,
} from "react-router-dom";

import { Brand } from "../components/ui/Brand";

import {
  useAuth,
} from "../features/auth/hooks/useAuth";

import {
  LogoutControl,
} from "../features/auth/components/LogoutControl";

import {
  donorNavigation,
  receiverNavigation,
} from "./navigation";

export function DashboardLayout() {
  const { state } = useAuth();

  if (state.status !== "authenticated") {
    return null;
  }

  const isDonor =
    state.user.role === "DONOR";

  const navigation = isDonor
    ? donorNavigation
    : receiverNavigation;

  const workspaceName = isDonor
    ? "Donor workspace"
    : "Receiver workspace";

  return (
    <div className="min-h-dvh bg-surface">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-4"
      >
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-border bg-background lg:flex">
        <div className="p-6">
          <Brand />
        </div>

        <p className="px-6 pb-3 text-caption font-semibold uppercase tracking-wide text-content-tertiary">
          Workspace
        </p>

        <nav
          aria-label="Desktop navigation"
          className="flex flex-1 flex-col gap-1 px-3"
        >
          {navigation.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                [
                  "flex min-h-11 items-center gap-3",
                  "rounded-control px-4 py-3",
                  "text-small font-medium",
                  isActive
                    ? "bg-brand-light text-brand"
                    : "text-content-secondary hover:bg-surface",
                ].join(" ")
              }
            >
              <item.icon
                size={22}
                aria-hidden="true"
              />

              <span className="min-w-0 flex-1">
                {item.label}
              </span>

              {item.path === ROUTES.NOTIFICATIONS && (
                <NotificationBadge />
              )}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-border p-5">
          <p className="text-caption text-content-secondary">
            FoodLoop
          </p>

          <p className="mt-1 text-small font-medium text-content">
            {workspaceName}
          </p>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-border bg-background">
          <div className="flex min-h-16 items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6 lg:px-8">
            <div className="min-w-0 lg:hidden">
              <Brand />
            </div>

            <p className="hidden text-small font-semibold text-content lg:block">
              {workspaceName}
            </p>

            <div className="flex shrink-0 items-center gap-1 sm:gap-3">
              <span className="rounded-pill bg-brand-light px-3 py-1 text-caption font-semibold text-brand">
                {isDonor
                  ? "Donor"
                  : "Receiver"}
              </span>

              <LogoutControl />
            </div>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto max-w-7xl p-4 pb-28 sm:p-6 sm:pb-28 lg:p-8"
        >
          <Outlet />
        </main>
      </div>

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {navigation.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              [
                "flex min-h-16 min-w-0 flex-col",
                "items-center justify-center gap-1 px-1 py-2",
                isActive
                  ? "text-brand"
                  : "text-content-secondary",
              ].join(" ")
            }
          >
            <span className="relative">
              <item.icon
                size={23}
                aria-hidden="true"
              />

              {item.path === ROUTES.NOTIFICATIONS && (
                <span className="absolute -right-3 -top-2">
                  <NotificationBadge />
                </span>
              )}
            </span>

            <span className="text-center text-[10px] leading-tight">
              {item.label}
            </span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
