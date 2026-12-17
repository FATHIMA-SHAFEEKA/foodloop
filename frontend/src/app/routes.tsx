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
  FeaturePlaceholder,
} from "../pages/shared/FeaturePlaceholder";

import {
  AccessDeniedPage,
} from "../pages/shared/AccessDeniedPage";

import {
  NotFoundPage,
} from "../pages/shared/NotFoundPage";

import {
  ErrorState,
} from "../components/feedback/ErrorState";

export const appRoutes: RouteObject[] = [
  {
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
                    element: (
                      <FeaturePlaceholder
                        title="Donor dashboard"
                        description="Manage your food contributions."
                      />
                    ),
                  },
                  {
                    path: ROUTES.DONOR.LISTINGS,
                    element: (
                      <FeaturePlaceholder
                        title="My listings"
                        description="Manage your published food listings."
                      />
                    ),
                  },
                  {
                    path: ROUTES.DONOR.CREATE_LISTING,
                    element: (
                      <FeaturePlaceholder
                        title="Create food listing"
                        description="Publish surplus food for collection."
                      />
                    ),
                  },
                  {
                    path: ROUTES.DONOR.CLAIMS,
                    element: (
                      <FeaturePlaceholder
                        title="Incoming claims"
                        description="Manage claims for your food listings."
                      />
                    ),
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
                    element: (
                      <FeaturePlaceholder
                        title="Receiver dashboard"
                        description="Discover food and manage your claims."
                      />
                    ),
                  },
                  {
                    path: ROUTES.RECEIVER.BROWSE,
                    element: (
                      <FeaturePlaceholder
                        title="Browse food"
                        description="Discover available surplus food."
                      />
                    ),
                  },
                  {
                    path: ROUTES.RECEIVER.CLAIMS,
                    element: (
                      <FeaturePlaceholder
                        title="My claims"
                        description="Manage your food reservations."
                      />
                    ),
                  },
                ],
              },

              {
                path: ROUTES.PROFILE,
                element: <ProfilePage />,
              },
              {
                path: ROUTES.NOTIFICATIONS,
                element: (
                  <FeaturePlaceholder
                    title="Notifications"
                    description="View your FoodLoop updates."
                  />
                ),
              },
            ],
          },
        ],
      },
    ],
  },
];