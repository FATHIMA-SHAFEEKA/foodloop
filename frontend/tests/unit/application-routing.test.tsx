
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
  render,
  screen,
  within,
} from "@testing-library/react";

import {
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";

import {
  createMemoryRouter,
  RouterProvider,
} from "react-router-dom";

import { appRoutes } from "../../src/app/routes";

import {
  AuthContext,
} from "../../src/features/auth/context/auth-context";

import type {
  AuthState,
} from "../../src/features/auth/types/auth.types";

import type {
  UserProfile,
} from "../../src/features/auth/types/auth-api.types";

import {
  getOwnProfile,
} from "../../src/features/auth/services/auth.service";

import {
  createAuthContextValue,
} from "../helpers/auth-context";

vi.mock(
  "../../src/features/auth/services/auth.service",
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import("../../src/features/auth/services/auth.service")
      >();

    return {
      ...actual,
      getOwnProfile: vi.fn(),
    };
  },
);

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

const guest: AuthState = {
  status: "unauthenticated",
  user: null,
};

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

const receiverProfile: UserProfile = {
  displayName: "Demo Receiver",
  phone: null,
  organizationName: null,
  organizationType: null,
  preferredLocation: "Colombo",
  profileImageUrl: null,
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

  vi.mocked(getOwnProfile).mockResolvedValue(
    receiverProfile,
  );
});

afterEach(() => {
  cleanup();

  for (const queryClient of queryClients) {
    queryClient.clear();
  }

  queryClients.length = 0;
});

function renderApplication(
  path: string,
  state: AuthState = guest,
) {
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

  const router = createMemoryRouter(appRoutes, {
    initialEntries: [path],
  });

  const result = render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider
        value={createAuthContextValue(state)}
      >
        <RouterProvider router={router} />
      </AuthContext.Provider>
    </QueryClientProvider>,
  );

  return {
    ...result,
    router,
    queryClient,
  };
}

describe("Application routing", () => {
  it("renders the public landing page", async () => {
    renderApplication("/");

    expect(
      await screen.findByRole("heading", {
        name: "Surplus food, shared before it expires.",
      }),
    ).toBeInTheDocument();
  });

  it("renders the registration page", async () => {
    renderApplication("/register");

    expect(
      await screen.findByRole("heading", {
        name: "Create your account",
      }),
    ).toBeInTheDocument();
  });

  it("redirects guests away from donor routes", async () => {
    const { router } = renderApplication(
      "/donor/dashboard",
    );

    expect(
      await screen.findByRole("heading", {
        name: "Welcome back",
      }),
    ).toBeInTheDocument();

    expect(
      router.state.location.pathname,
    ).toBe("/login");
  });

  it("redirects guests away from receiver routes", async () => {
    renderApplication("/receiver/browse");

    expect(
      await screen.findByRole("heading", {
        name: "Welcome back",
      }),
    ).toBeInTheDocument();
  });

  it("protects shared profile routes", async () => {
    renderApplication("/profile");

    expect(
      await screen.findByRole("heading", {
        name: "Welcome back",
      }),
    ).toBeInTheDocument();

    expect(
      getOwnProfile,
    ).not.toHaveBeenCalled();
  });

  it("renders the donor workspace", async () => {
    renderApplication(
      "/donor/dashboard",
      donor,
    );

    expect(
      await screen.findByRole("heading", {
        name: "Your contribution matters.",
      }),
    ).toBeInTheDocument();

    const navigation = screen.getByRole(
      "navigation",
      {
        name: "Desktop navigation",
      },
    );

    expect(
      within(navigation).getByRole("link", {
        name: "My listings",
      }),
    ).toBeInTheDocument();

    expect(
      within(navigation).queryByRole("link", {
        name: "Browse food",
      }),
    ).not.toBeInTheDocument();
  });

  it("renders the receiver workspace", async () => {
    renderApplication(
      "/receiver/dashboard",
      receiver,
    );

    expect(
      await screen.findByRole("heading", {
        name: "Receiver dashboard",
      }),
    ).toBeInTheDocument();

    const navigation = screen.getByRole(
      "navigation",
      {
        name: "Mobile navigation",
      },
    );

    expect(
      within(navigation).getByRole("link", {
        name: "Browse food",
      }),
    ).toBeInTheDocument();

    expect(
      within(navigation).queryByRole("link", {
        name: "My listings",
      }),
    ).not.toBeInTheDocument();
  });

  it("denies receivers access to donor pages", async () => {
    renderApplication(
      "/donor/listings",
      receiver,
    );

    expect(
      await screen.findByRole("heading", {
        name: "Access denied",
      }),
    ).toBeInTheDocument();
  });

  it("denies donors access to receiver pages", async () => {
    renderApplication(
      "/receiver/browse",
      donor,
    );

    expect(
      await screen.findByRole("heading", {
        name: "Access denied",
      }),
    ).toBeInTheDocument();
  });

  it("allows authenticated users to access their profile", async () => {
    const { router } = renderApplication(
      "/profile",
      receiver,
    );

    expect(
      await screen.findByRole("heading", {
        name: "My profile",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", {
        name: "Demo Receiver",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText("Email address"),
    ).toHaveValue("receiver@example.test");

    expect(
      screen.getByLabelText("Email address"),
    ).toHaveAttribute("readonly");

    expect(
      screen.getByLabelText("Preferred location"),
    ).toHaveValue("Colombo");

    expect(
      getOwnProfile,
    ).toHaveBeenCalledTimes(1);

    expect(
      router.state.location.pathname,
    ).toBe("/profile");
  });

  it("renders a not-found page for unknown routes", async () => {
    renderApplication("/unknown-page");

    expect(
      await screen.findByRole("heading", {
        name: "Page not found",
      }),
    ).toBeInTheDocument();
  });
});
