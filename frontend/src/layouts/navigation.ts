import {
  House,
  ListBullets,
  HandHeart,
  MagnifyingGlass,
  PlusCircle,
} from "@phosphor-icons/react";

import type { Icon } from "@phosphor-icons/react";

import { matchPath } from "react-router-dom";
import { ROUTES } from "../app/route-paths";

export interface NavigationItem {
  label: string;
  mobileLabel: string;
  mobileAccessibleLabel?: string;
  path: string;
  icon: Icon;
  exact?: boolean;
}

export const donorPostItem: NavigationItem = {
  label: "Post food",
  mobileLabel: "Post",
  path: ROUTES.DONOR.CREATE_LISTING,
  icon: PlusCircle,
  exact: true,
};

export const donorNavigation: NavigationItem[] = [
  {
    label: "Dashboard",
    mobileLabel: "Home",
    mobileAccessibleLabel: "Home dashboard",
    path: ROUTES.DONOR.DASHBOARD,
    icon: House,
    exact: true,
  },
  {
    label: "My listings",
    mobileLabel: "Listings",
    path: ROUTES.DONOR.LISTINGS,
    icon: ListBullets,
  },
  {
    label: "Reservations",
    mobileLabel: "Reservations",
    path: ROUTES.DONOR.CLAIMS,
    icon: HandHeart,
  },
];

export const receiverNavigation: NavigationItem[] = [
  {
    label: "Dashboard",
    mobileLabel: "Home",
    mobileAccessibleLabel: "Home dashboard",
    path: ROUTES.RECEIVER.DASHBOARD,
    icon: House,
    exact: true,
  },
  {
    label: "Browse food",
    mobileLabel: "Browse",
    path: ROUTES.RECEIVER.BROWSE,
    icon: MagnifyingGlass,
  },
  {
    label: "Reservations",
    mobileLabel: "Reservations",
    path: ROUTES.RECEIVER.CLAIMS,
    icon: HandHeart,
  },
];

export function isNavigationItemActive(
  item: NavigationItem,
  pathname: string,
): boolean {
  // Creating a listing has its own navigation action. Do not
  // highlight the parent listings section at the same time.
  if (
    item.path === ROUTES.DONOR.LISTINGS &&
    matchPath({ path: ROUTES.DONOR.CREATE_LISTING, end: true }, pathname)
  ) {
    return false;
  }

  return Boolean(
    matchPath({ path: item.path, end: item.exact ?? false }, pathname),
  );
}
