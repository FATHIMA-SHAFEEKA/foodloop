import { useEffect, useRef } from "react";
import { matchPath, useLocation, useNavigationType } from "react-router-dom";

import { ROUTES } from "../../app/route-paths";

const homeTitle = "FoodLoop — Surplus Food Redistribution";

// Keep titles descriptive without including route parameters, query data,
// account identifiers, or security fragments.
const titles: ReadonlyArray<readonly [string, string]> = [
  [ROUTES.LOGIN, "Sign in"],
  [ROUTES.REGISTER, "Create your account"],
  ["/forgot-password", "Forgot password"],
  ["/reset-password", "Reset password"],
  ["/verify-email", "Verify email"],
  [ROUTES.ACCESS_DENIED, "Access denied"],
  [ROUTES.DONOR.ROOT, "Donor dashboard"],
  [ROUTES.DONOR.DASHBOARD, "Donor dashboard"],
  [ROUTES.DONOR.LISTINGS, "My listings"],
  [ROUTES.DONOR.CREATE_LISTING, "Publish surplus food"],
  [`${ROUTES.DONOR.LISTINGS}/:id/edit`, "Edit listing"],
  [`${ROUTES.DONOR.LISTINGS}/:id`, "Listing details"],
  [ROUTES.DONOR.CLAIMS, "Donor reservations"],
  [`${ROUTES.DONOR.CLAIMS}/:id`, "Reservation details"],
  [ROUTES.RECEIVER.ROOT, "Receiver dashboard"],
  [ROUTES.RECEIVER.DASHBOARD, "Receiver dashboard"],
  [ROUTES.RECEIVER.BROWSE, "Browse food"],
  [`${ROUTES.RECEIVER.BROWSE}/:id`, "Food details"],
  [ROUTES.RECEIVER.CLAIMS, "My reservations"],
  [`${ROUTES.RECEIVER.CLAIMS}/:id`, "Reservation details"],
  [ROUTES.PROFILE, "My profile"],
  [ROUTES.NOTIFICATIONS, "Notifications"],
];

export function getRouteTitle(pathname: string): string {
  if (pathname === ROUTES.HOME) return homeTitle;
  const route = titles.find(([pattern]) =>
    matchPath({ path: pattern, end: true }, pathname),
  );
  return `${route?.[1] ?? "Page not found"} | FoodLoop`;
}

export function useMainNavigation() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  const mainRef = useRef<HTMLElement>(null);
  const previousPath = useRef<string | null>(null);

  useEffect(() => {
    if (previousPath.current === pathname) return;

    const initialDocument = previousPath.current === null && navigationType === "POP";
    previousPath.current = pathname;
    document.title = getRouteTitle(pathname);

    // A direct load leaves keyboard focus at the document start. A client-side
    // page navigation moves focus to the main landmark even across layouts.
    // Query/filter changes and fragment changes do not steal focus.
    if (!initialDocument && mainRef.current) {
      mainRef.current.focus({ preventScroll: true });
      document.scrollingElement?.scrollTo?.({ top: 0, behavior: "auto" });
    }
  }, [pathname, navigationType]);

  return mainRef;
}
