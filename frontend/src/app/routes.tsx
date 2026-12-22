import { AccountSecurityPage } from "../pages/public/AccountSecurityPage";

import { Navigate } from "react-router-dom";

import type { RouteObject } from "react-router-dom";

import { ROUTES } from "./route-paths";

import { PublicLayout } from "../layouts/PublicLayout";
import { DashboardLayout } from "../layouts/DashboardLayout";
import { ProfilePage } from "../pages/shared/ProfilePage";

import {
  ProtectedRoute,
} from "../features/auth/components/ProtectedRoute";

import {
  GuestOnlyRoute,
} from "../features/auth/components/GuestOnlyRoute";

import { HomePage } from "../pages/public/HomePage";
import { LoginPage } from "../pages/public/LoginPage";
import { RegisterPage } from "../pages/public/RegisterPage";

import {
  AccessDeniedPage,
} from "../pages/shared/AccessDeniedPage";

import {
  NotFoundPage,
} from "../pages/shared/NotFoundPage";

import {
  ErrorState,
} from "../components/feedback/ErrorState";

import { LoadingState } from "../components/feedback/LoadingState";

export const appRoutes: RouteObject[] = [
  {
    hydrateFallbackElement: <LoadingState message="Loading workspace..." />,
    errorElement: (
      <ErrorState
        title="Unable to display this page"
        message="Please refresh the page or try again later."
      />
    ),

    children: [
      {
        element: <PublicLayout />,

        children: [
          {
            path: "/forgot-password",
            element: <AccountSecurityPage key="forgot" mode="forgot" />,
          },
          {
            path: "/reset-password",
            element: <AccountSecurityPage key="reset" mode="reset" />,
          },
          {
            path: "/verify-email",
            element: <AccountSecurityPage key="verify" mode="verify" />,
          },
          {
            path: ROUTES.HOME,
            element: <HomePage />,
          },

          {
            element: <GuestOnlyRoute />,

            children: [
              {
                path: ROUTES.LOGIN,
                element: <LoginPage />,
              },
              {
                path: ROUTES.REGISTER,
                element: <RegisterPage />,
              },
            ],
          },

          {
            path: ROUTES.ACCESS_DENIED,
            element: <AccessDeniedPage />,
          },
          {
            path: "*",
            element: <NotFoundPage />,
          },
        ],
      },

      {
        element: <ProtectedRoute />,

        children: [
          {
            element: <DashboardLayout />,

            children: [
              {
                element: (
                  <ProtectedRoute
                    allowedRoles={["DONOR"]}
                  />
                ),

                children: [
                  {
                    path: ROUTES.DONOR.ROOT,
                    element: (
                      <Navigate
                        to={ROUTES.DONOR.DASHBOARD}
                        replace
                      />
                    ),
                  },
                  {
                    path: ROUTES.DONOR.DASHBOARD,
                    lazy: async () => {
                      const { DonorDashboardPage } = await import("../pages/donor/DonorDashboardPage");
                      return { Component: DonorDashboardPage };
                    },
                  },
                  {
                    path: ROUTES.DONOR.LISTINGS,
                    lazy: async () => {
                      const { DonorListingsPage } = await import("../pages/donor/DonorListingsPage");
                      return { Component: DonorListingsPage };
                    },
                  },
                  {
                    path: ROUTES.DONOR.CREATE_LISTING,
                    lazy: async () => {
                      const { CreateListingPage } = await import("../pages/donor/CreateListingPage");
                      return { Component: CreateListingPage };
                    },
                  },
                  {
                    path: `${ROUTES.DONOR.LISTINGS}/:id`,
                    lazy: async () => {
                      const { DonorListingDetailsPage } = await import("../pages/donor/DonorListingDetailsPage");
                      return { Component: DonorListingDetailsPage };
                    },
                  },
                  {
                    path: `${ROUTES.DONOR.LISTINGS}/:id/edit`,
                    lazy: async () => {
                      const { EditListingPage } = await import("../pages/donor/EditListingPage");
                      return { Component: EditListingPage };
                    },
                  },
                  {
                    path: ROUTES.DONOR.CLAIMS,
                    lazy: async () => {
                      const { DonorClaimsPage } = await import("../pages/donor/DonorClaimsPage");
                      return { Component: DonorClaimsPage };
                    },
                  },
                  {
                    path: `${ROUTES.DONOR.CLAIMS}/:id`,
                    lazy: async () => {
                      const { DonorClaimDetailsPage } = await import("../pages/donor/DonorClaimDetailsPage");
                      return { Component: DonorClaimDetailsPage };
                    },
                  },
                ],
              },

              {
                element: (
                  <ProtectedRoute
                    allowedRoles={["RECEIVER"]}
                  />
                ),

                children: [
                  {
                    path: ROUTES.RECEIVER.ROOT,
                    element: (
                      <Navigate
                        to={ROUTES.RECEIVER.DASHBOARD}
                        replace
                      />
                    ),
                  },
                  {
                    path: ROUTES.RECEIVER.DASHBOARD,
                    lazy: async () => {
                      const { ReceiverDashboardPage } = await import("../pages/receiver/ReceiverDashboardPage");
                      return { Component: ReceiverDashboardPage };
                    },
                  },
                  {
                    path: ROUTES.RECEIVER.BROWSE,
                    lazy: async () => {
                      const { BrowseFoodPage } = await import("../pages/receiver/BrowseFoodPage");
                      return { Component: BrowseFoodPage };
                    },
                  },
                  {
                    path: `${ROUTES.RECEIVER.BROWSE}/:id`,
                    lazy: async () => {
                      const { FoodDetailsPage } = await import("../pages/receiver/FoodDetailsPage");
                      return { Component: FoodDetailsPage };
                    },
                  },
                  {
                    path: ROUTES.RECEIVER.CLAIMS,
                    lazy: async () => {
                      const { MyReservationsPage } = await import("../pages/receiver/MyReservationsPage");
                      return { Component: MyReservationsPage };
                    },
                  },
                  {
                    path: `${ROUTES.RECEIVER.CLAIMS}/:id`,
                    lazy: async () => {
                      const { ReservationDetailsPage } = await import("../pages/receiver/ReservationDetailsPage");
                      return { Component: ReservationDetailsPage };
                    },
                  },
                ],
              },

              {
                path: ROUTES.PROFILE,
                element: <ProfilePage />,
              },
              {
                path: ROUTES.NOTIFICATIONS,
                lazy: async () => {
                  const { NotificationsPage } = await import("../pages/shared/NotificationsPage");
                  return { Component: NotificationsPage };
                },
              },
            ],
          },
        ],
      },
    ],
  },
];
