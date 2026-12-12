
import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "../services/api-error";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,

      refetchOnWindowFocus: true,
      refetchOnReconnect: true,

      retry: (failureCount, error) => {
        if (failureCount >= 1) {
          return false;
        }

        if (!(error instanceof ApiError)) {
          return false;
        }

        return (
          error.kind === "network" ||
          error.kind === "timeout" ||
          error.kind === "server"
        );
      },
    },

    mutations: {
      retry: false,
    },
  },
});
