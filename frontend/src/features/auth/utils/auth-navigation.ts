import { ROUTES } from "../../../app/route-paths";

import type {
  UserRole,
} from "../types/auth.types";

export function getDashboardPath(
  role: UserRole,
): string {
  return role === "DONOR"
    ? ROUTES.DONOR.DASHBOARD
    : ROUTES.RECEIVER.DASHBOARD;
}

export function getPostLoginPath(
  role: UserRole,
  locationState: unknown,
): string {
  const fallback = getDashboardPath(role);

  if (
    typeof locationState !== "object" ||
    locationState === null ||
    !("from" in locationState)
  ) {
    return fallback;
  }

  const from = locationState.from;

  if (
    typeof from !== "object" ||
    from === null ||
    !("pathname" in from) ||
    typeof from.pathname !== "string"
  ) {
    return fallback;
  }

  const sharedPaths: readonly string[] = [
    ROUTES.PROFILE,
    ROUTES.NOTIFICATIONS,
  ];

  const rolePaths: readonly string[] =
    role === "DONOR"
      ? [
          ROUTES.DONOR.ROOT,
          ROUTES.DONOR.DASHBOARD,
          ROUTES.DONOR.LISTINGS,
          ROUTES.DONOR.CREATE_LISTING,
          ROUTES.DONOR.CLAIMS,
        ]
      : [
          ROUTES.RECEIVER.ROOT,
          ROUTES.RECEIVER.DASHBOARD,
          ROUTES.RECEIVER.BROWSE,
          ROUTES.RECEIVER.CLAIMS,
        ];

  const allowedPaths = [
    ...sharedPaths,
    ...rolePaths,
  ];

  if (!allowedPaths.includes(from.pathname)) {
    return fallback;
  }

  const search =
    "search" in from &&
    typeof from.search === "string" &&
    from.search.startsWith("?") &&
    !/[\r\n#]/.test(from.search)
      ? from.search
      : "";

  return `${from.pathname}${search}`;
}