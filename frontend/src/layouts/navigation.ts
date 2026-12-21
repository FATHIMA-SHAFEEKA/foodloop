
import {
  House,
  ListBullets,
  HandHeart,
  Bell,
  UserCircle,
  MagnifyingGlass,
} from "@phosphor-icons/react";

import type { Icon } from "@phosphor-icons/react";

import { ROUTES } from "../app/route-paths";

export interface NavigationItem {
  label: string;
  path: string;
  icon: Icon;
}

export const donorNavigation: NavigationItem[] = [
  {
    label: "Dashboard",
    path: ROUTES.DONOR.DASHBOARD,
    icon: House,
  },
  {
    label: "My listings",
    path: ROUTES.DONOR.LISTINGS,
    icon: ListBullets,
  },
  {
    label: "Reservations",
    path: ROUTES.DONOR.CLAIMS,
    icon: HandHeart,
  },
  {
    label: "Notifications",
    path: ROUTES.NOTIFICATIONS,
    icon: Bell,
  },
  {
    label: "Profile",
    path: ROUTES.PROFILE,
    icon: UserCircle,
  },
];

export const receiverNavigation: NavigationItem[] = [
  {
    label: "Dashboard",
    path: ROUTES.RECEIVER.DASHBOARD,
    icon: House,
  },
  {
    label: "Browse food",
    path: ROUTES.RECEIVER.BROWSE,
    icon: MagnifyingGlass,
  },
  {
    label: "Reservations",
    path: ROUTES.RECEIVER.CLAIMS,
    icon: HandHeart,
  },
  {
    label: "Notifications",
    path: ROUTES.NOTIFICATIONS,
    icon: Bell,
  },
  {
    label: "Profile",
    path: ROUTES.PROFILE,
    icon: UserCircle,
  },
];
