import { useId } from "react";
import { Bell } from "@phosphor-icons/react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";

import { SkipLink } from "../components/accessibility/SkipLink";
import { useMainNavigation } from "../components/accessibility/route-accessibility";
import { keepWorkspaceFocusVisible } from "../components/accessibility/workspace-focus";

import { ROUTES } from "../app/route-paths";
import { Brand } from "../components/ui/Brand";
import { LogoutControl } from "../features/auth/components/LogoutControl";
import { useAuth } from "../features/auth/hooks/useAuth";
import { NotificationBadge } from "../features/notifications/components/NotificationBadge";
import { useUnreadCount } from "../features/notifications/hooks/useNotifications";
import {
  donorNavigation,
  donorPostItem,
  isNavigationItemActive,
  receiverNavigation,
  type NavigationItem,
} from "./navigation";

import "../styles/dashboard-shell.css";

interface WorkspaceLinkProps {
  item: NavigationItem;
  pathname: string;
  mobile?: boolean;
  primary?: boolean;
}

function WorkspaceLink({
  item,
  pathname,
  mobile = false,
  primary = false,
}: WorkspaceLinkProps) {
  const active = isNavigationItemActive(item, pathname);
  const Icon = item.icon;

  return (
    <Link
      to={item.path}
      aria-label={mobile ? item.mobileAccessibleLabel ?? item.label : item.label}
      aria-current={active ? "page" : undefined}
      className={[
        mobile ? "workspace-mobile-link" : "workspace-side-link",
        primary ? "workspace-post-link" : "",
      ].filter(Boolean).join(" ")}
    >
      <span className="workspace-link-icon">
        <Icon size={22} weight={active ? "fill" : "regular"} aria-hidden="true" />
      </span>
      <span>{mobile ? item.mobileLabel : item.label}</span>
    </Link>
  );
}

function NotificationLink({ userId }: { userId: string }) {
  const descriptionId = useId();
  const { data, isSuccess, isError } = useUnreadCount(userId);
  const count = isSuccess ? data.unreadCount : undefined;

  return (
    <NavLink
      to={ROUTES.NOTIFICATIONS}
      aria-label="Notifications"
      aria-describedby={count !== undefined || isError ? descriptionId : undefined}
      title="Notifications"
      className="workspace-notification-link"
    >
      {({ isActive }) => (
        <>
          <Bell size={23} weight={isActive ? "fill" : "regular"} aria-hidden="true" />
          {isError && (
            <span id={descriptionId} className="sr-only">Unread count unavailable</span>
          )}
          {count !== undefined && (
            <>
              <span id={descriptionId} className="sr-only">
                {count === 0
                  ? "No unread notifications"
                  : `${count} unread notification${count === 1 ? "" : "s"}`}
              </span>
              <span className="workspace-notification-count">
                <NotificationBadge count={count} />
              </span>
            </>
          )}
        </>
      )}
    </NavLink>
  );
}

export function DashboardLayout() {
  const { state } = useAuth();
  const { pathname } = useLocation();
  const mainRef = useMainNavigation();

  if (state.status !== "authenticated") {
    return null;
  }

  const { user } = state;
  const isDonor = user.role === "DONOR";
  const roleLabel = isDonor ? "Donor" : "Receiver";
  const home = isDonor ? ROUTES.DONOR.DASHBOARD : ROUTES.RECEIVER.DASHBOARD;
  const navigation = isDonor ? donorNavigation : receiverNavigation;
  const mobileNavigation = isDonor
    ? [donorNavigation[0], donorPostItem, ...donorNavigation.slice(1)]
    : receiverNavigation;

  const activeItem = mobileNavigation.find((item) =>
    isNavigationItemActive(item, pathname),
  );
  const sectionLabel = pathname === ROUTES.NOTIFICATIONS
    ? "Notifications"
    : pathname === ROUTES.PROFILE
      ? "Profile"
      : activeItem?.label ?? "Workspace";

  const initial = user.email.trim().charAt(0).toUpperCase() || "?";

  return (
    <div className="workspace-shell">
      <SkipLink className="workspace-skip-link" />

      <aside className="workspace-sidebar">
        <div className="workspace-sidebar-brand">
          <Brand to={home} />
          <p className="workspace-role-label">{roleLabel} workspace</p>
        </div>

        <nav aria-label="Desktop navigation" className="workspace-side-nav">
          {isDonor && (
            <WorkspaceLink item={donorPostItem} pathname={pathname} primary />
          )}

          <div className="workspace-nav-group">
            {navigation.map((item) => (
              <WorkspaceLink key={item.path} item={item} pathname={pathname} />
            ))}
          </div>
        </nav>

        <div className="workspace-side-account">
          <div className="workspace-account-initial" aria-hidden="true">{initial}</div>
          <div className="workspace-account-details">
            <p className="workspace-account-role">{roleLabel} account</p>
            <p className="workspace-account-email" title={user.email}>{user.email}</p>
          </div>
        </div>
      </aside>

      <div className="workspace-body">
        <header className="workspace-header">
          <div className="workspace-header-inner">
            <div className="workspace-mobile-brand">
              <Brand to={home} />
            </div>
            <p className="workspace-current-section">{sectionLabel}</p>

            <div className="workspace-header-actions">
              <NotificationLink userId={user.id} />

              <NavLink
                to={ROUTES.PROFILE}
                aria-label="Profile"
                title="Profile"
                className="workspace-profile-link"
              >
                <span className="workspace-profile-initial" aria-hidden="true">
                  {initial}
                </span>
                <span className="workspace-profile-label">Profile</span>
              </NavLink>

              <span className="workspace-action-divider" aria-hidden="true" />

              <LogoutControl />
            </div>
          </div>
        </header>

        <main id="main-content" ref={mainRef} tabIndex={-1} className="workspace-main"
          onFocusCapture={keepWorkspaceFocusVisible}>
          <Outlet />
        </main>
      </div>

      <nav
        aria-label="Mobile navigation"
        className={`workspace-mobile-nav ${isDonor ? "workspace-mobile-nav-donor" : ""}`}
      >
        {mobileNavigation.map((item) => (
          <WorkspaceLink
            key={item.path}
            item={item}
            pathname={pathname}
            mobile
            primary={item.path === ROUTES.DONOR.CREATE_LISTING}
          />
        ))}
      </nav>
    </div>
  );
}
