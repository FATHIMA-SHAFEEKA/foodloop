
import {
  Navigate,
  Outlet,
  useLocation,
} from "react-router-dom";

import { useAuth } from "../hooks/useAuth";

import type {
  UserRole,
} from "../types/auth.types";

import {
  LoadingState,
} from "../../../components/feedback/LoadingState";

import {
  ErrorState,
} from "../../../components/feedback/ErrorState";

interface ProtectedRouteProps {
  allowedRoles?: readonly UserRole[];
}

export function ProtectedRoute({
  allowedRoles,
}: ProtectedRouteProps) {
  const { state } = useAuth();
  const location = useLocation();

  if (state.status === "loading") {
    return (
      <LoadingState
        message="Checking your session..."
      />
    );
  }

  if (state.status === "error") {
    return (
      <ErrorState
        title="Unable to verify your session"
        message="Please refresh the page or try again later."
      />
    );
  }

  if (state.status === "unauthenticated") {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: {
            pathname: location.pathname,
            search: location.search,
          },
        }}
      />
    );
  }

  if (
    allowedRoles &&
    !allowedRoles.includes(state.user.role)
  ) {
    return (
      <Navigate
        to="/access-denied"
        replace
      />
    );
  }

  return <Outlet />;
}
