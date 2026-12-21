import "@testing-library/jest-dom/vitest";

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import {
  createMemoryRouter,
  RouterProvider,
} from "react-router-dom";

import {
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";

import { appRoutes } from "../../src/app/routes";

import {
  AuthContext,
} from "../../src/features/auth/context/auth-context";

import type {
  AuthState,
} from "../../src/features/auth/types/auth.types";

import {
  createAuthContextValue,
} from "../helpers/auth-context";

import {
  getDonorDashboard,
  getReceiverDashboard,
  getOwnedListings,
} from "../../src/features/listings/services/listing.service";

vi.mock(
  "../../src/features/listings/services/listing.service",
  async (importOriginal) => {
    const actual = await importOriginal<
      typeof import("../../src/features/listings/services/listing.service")
    >();

    return {
      ...actual,
      getDonorDashboard: vi.fn(),
      getReceiverDashboard: vi.fn(),
      getOwnedListings: vi.fn(),
    };
  },
);

const donor: AuthState = {
  status: "authenticated",
  user: {
    id: "test-donor",
    email: "donor@example.test",
    role: "DONOR",
  },
};

const receiver: AuthState = {
  status: "authenticated",
  user: {
    id: "test-receiver",
    email: "receiver@example.test",
    role: "RECEIVER",
  },
};

const queryClients: QueryClient[] = [];

beforeEach(() => {
  vi.resetAllMocks();

  vi.mocked(getDonorDashboard).mockResolvedValue({
    summary: {
      activeListings: 0,
      availablePortions: 0,
      reservedPortions: 0,
      collectedPortions: 0,
      completedCollections: 0,
    },
    recentListings: [],
    upcomingClaims: [],
  });

  vi.mocked(getReceiverDashboard).mockResolvedValue({
    summary: {
      availableListings: 0,
      activeReservations: 0,
      collectedPortions: 0,
      completedCollections: 0,
    },
    recommendedListings: [],
    upcomingClaims: [],
  });

  vi.mocked(getOwnedListings).mockResolvedValue({
    success: true,
    data: [],
    meta: {
      page: 1,
      limit: 10,
      total: 0,
      totalPages: 0,
    },
  });
});

function renderApplication(
  path: string,
  state: AuthState,
  locationState?: unknown,
) {
  const refreshSession = vi.fn(
    async () => {},
  );

  const context = {
    ...createAuthContextValue(state),
    refreshSession,
  };

  const router = createMemoryRouter(
    appRoutes,
    {
      initialEntries: [
        {
          pathname: path,
          state: locationState,
        },
      ],
    },
  );

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: Infinity,
        refetchOnWindowFocus: false,
      },
      mutations: {
        retry: false,
      },
    },
  });

  queryClients.push(queryClient);

  render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={context}>
        <RouterProvider router={router} />
      </AuthContext.Provider>
    </QueryClientProvider>,
  );

  return {
    router,
    refreshSession,
  };
}

afterEach(() => {
  cleanup();

  for (const queryClient of queryClients) {
    queryClient.clear();
  }

  queryClients.length = 0;
});

describe("Guest-only authentication routes", () => {
  it("AUTH-F054 waits for session restoration", () => {
    renderApplication("/login", {
      status: "loading",
      user: null,
    });

    expect(
      screen.getByText(
        "Checking your session...",
      ),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("heading", {
        name: "Welcome back",
      }),
    ).not.toBeInTheDocument();
  });

  it("AUTH-F055 redirects authenticated donors away from login", async () => {
    const { router } = renderApplication(
      "/login",
      donor,
    );

    expect(
      await screen.findByRole("heading", {
        name: "Your contribution matters.",
      }),
    ).toBeInTheDocument();

    expect(
      router.state.location.pathname,
    ).toBe("/donor/dashboard");
  });

  it("AUTH-F056 redirects authenticated receivers away from registration", async () => {
    const { router } = renderApplication(
      "/register",
      receiver,
    );

    expect(
      await screen.findByRole("heading", {
        name: "Receiver dashboard",
      }),
    ).toBeInTheDocument();

    expect(
      router.state.location.pathname,
    ).toBe("/receiver/dashboard");
  });

  it("AUTH-F057 restores an authorized requested destination", async () => {
    const { router } = renderApplication(
      "/login",
      donor,
      {
        from: {
          pathname: "/donor/listings",
          search: "?status=active",
        },
      },
    );

    expect(
      await screen.findByRole("heading", {
        name: "My listings",
      }),
    ).toBeInTheDocument();

    expect(
      router.state.location.pathname,
    ).toBe("/donor/listings");

    expect(
      router.state.location.search,
    ).toBe("?status=active");

    expect(
      await screen.findByRole("heading", {
        name: "No listings found",
      }),
    ).toBeInTheDocument();

    expect(getOwnedListings).toHaveBeenCalled();
  });

  it("AUTH-F058 provides session recovery when restoration fails", () => {
    const { refreshSession } =
      renderApplication("/login", {
        status: "error",
        user: null,
      });

    expect(
      screen.getByRole("heading", {
        name: "Unable to verify your session",
      }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("heading", {
        name: "Welcome back",
      }),
    ).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Try again",
      }),
    );

    expect(
      refreshSession,
    ).toHaveBeenCalledTimes(1);
  });
});
