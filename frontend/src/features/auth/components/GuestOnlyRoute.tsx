import {
  Navigate,
  Outlet,
  useLocation,
} from "react-router-dom";

import {
  useAuth,
} from "../hooks/useAuth";

import {
  getPostLoginPath,
} from "../utils/auth-navigation";

import {
  LoadingState,
} from "../../../components/feedback/LoadingState";

import {
  Button,
} from "../../../components/ui/Button";

export function GuestOnlyRoute() {
  const {
    state,
    refreshSession,
  } = useAuth();

  const location = useLocation();

  if (state.status === "loading") {
    return (
      <LoadingState
        message="Checking your session..."
      />
    );
  }

  if (state.status === "authenticated") {
    return (
      <Navigate
        to={getPostLoginPath(
          state.user.role,
          location.state,
        )}
        replace
      />
    );
  }

  if (state.status === "error") {
    return (
      <section className="page-container py-16">
        <div className="mx-auto max-w-md rounded-card border border-border bg-background p-6 text-center">
          <h1 className="text-heading-2">
            Unable to verify your session
          </h1>

          <p className="mt-3 text-small text-content-secondary">
            Check your connection and try again
            before continuing.
          </p>

          <Button
            className="mt-6"
            onClick={() => {
              void refreshSession();
            }}
          >
            Try again
          </Button>
        </div>
      </section>
    );
  }

  return <Outlet />;
}