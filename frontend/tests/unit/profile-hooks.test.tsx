
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  act,
  cleanup,
  renderHook,
  waitFor,
} from "@testing-library/react";

import {
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";

import type { ReactNode } from "react";

import {
  profileQueryKey,
  useProfile,
  useUpdateProfile,
} from "../../src/features/profile/hooks/useProfile";

import {
  getOwnProfile,
  updateOwnProfile,
} from "../../src/features/auth/services/auth.service";

import type {
  UserProfile,
} from "../../src/features/auth/types/auth-api.types";

vi.mock(
  "../../src/features/auth/services/auth.service",
  () => ({
    getOwnProfile: vi.fn(),
    updateOwnProfile: vi.fn(),
  }),
);

const getProfileMock = vi.mocked(getOwnProfile);
const updateProfileMock = vi.mocked(updateOwnProfile);

const userId = "test-receiver";
const otherUserId = "test-donor";

const profile: UserProfile = {
  displayName: "Demo Receiver",
  phone: null,
  organizationName: null,
  organizationType: null,
  preferredLocation: "Colombo",
  profileImageUrl: null,
};

const updatedProfile: UserProfile = {
  ...profile,
  preferredLocation: "Negombo",
};

const clients: QueryClient[] = [];

function createTestClient() {
  const client = new QueryClient({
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

  clients.push(client);

  function Wrapper({
    children,
  }: {
    children: ReactNode;
  }) {
    return (
      <QueryClientProvider client={client}>
        {children}
      </QueryClientProvider>
    );
  }

  return { client, Wrapper };
}

beforeEach(() => {
  vi.resetAllMocks();

  getProfileMock.mockResolvedValue(profile);
  updateProfileMock.mockResolvedValue(updatedProfile);
});

afterEach(() => {
  cleanup();

  for (const client of clients) {
    client.clear();
  }

  clients.length = 0;
});

describe("Profile data management", () => {
  it("AUTH-F073 retrieves the authenticated user's profile", async () => {
    const { client, Wrapper } = createTestClient();

    const { result } = renderHook(
      () => useProfile(userId),
      { wrapper: Wrapper },
    );

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toEqual(profile);

    expect(getProfileMock).toHaveBeenCalledTimes(1);

    expect(
      getProfileMock.mock.calls[0]?.[0],
    ).toBeInstanceOf(AbortSignal);

    expect(
      client.getQueryData(profileQueryKey(userId)),
    ).toEqual(profile);
  });

  it("AUTH-F074 isolates cached profiles between accounts", () => {
    const { client } = createTestClient();

    const donorProfile = {
      ...profile,
      displayName: "Demo Donor",
    };

    client.setQueryData(
      profileQueryKey(userId),
      profile,
    );

    client.setQueryData(
      profileQueryKey(otherUserId),
      donorProfile,
    );

    expect(profileQueryKey(userId)).not.toEqual(
      profileQueryKey(otherUserId),
    );

    expect(
      client.getQueryData(profileQueryKey(userId)),
    ).toEqual(profile);

    expect(
      client.getQueryData(
        profileQueryKey(otherUserId),
      ),
    ).toEqual(donorProfile);
  });

  it("AUTH-F075 handles profile retrieval failures", async () => {
    const { Wrapper } = createTestClient();

    getProfileMock.mockRejectedValue(
      new Error("Profile retrieval failed"),
    );

    const { result } = renderHook(
      () => useProfile(userId),
      { wrapper: Wrapper },
    );

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.data).toBeUndefined();
  });

  it("AUTH-F076 submits updates and refreshes only the correct cached profile", async () => {
    const { client, Wrapper } = createTestClient();

    client.setQueryData(
      profileQueryKey(userId),
      profile,
    );

    client.setQueryData(
      profileQueryKey(otherUserId),
      profile,
    );

    const { result } = renderHook(
      () => useUpdateProfile(userId),
      { wrapper: Wrapper },
    );

    await act(async () => {
      await result.current.mutateAsync({
        preferredLocation: "Negombo",
      });
    });

    expect(
      updateProfileMock,
    ).toHaveBeenCalledExactlyOnceWith({
      preferredLocation: "Negombo",
    });

    expect(
      client.getQueryData(profileQueryKey(userId)),
    ).toEqual(updatedProfile);

    expect(
      client.getQueryData(
        profileQueryKey(otherUserId),
      ),
    ).toEqual(profile);
  });

  it("AUTH-F077 does not recreate a removed profile cache after a delayed mutation", async () => {
    const { client, Wrapper } = createTestClient();

    let resolveUpdate!: (
      value: UserProfile,
    ) => void;

    updateProfileMock.mockReturnValue(
      new Promise<UserProfile>((resolve) => {
        resolveUpdate = resolve;
      }),
    );

    client.setQueryData(
      profileQueryKey(userId),
      profile,
    );

    const { result } = renderHook(
      () => useUpdateProfile(userId),
      { wrapper: Wrapper },
    );

    let pendingUpdate!: Promise<UserProfile>;

    act(() => {
      pendingUpdate = result.current.mutateAsync({
        preferredLocation: "Negombo",
      });
    });

    await waitFor(() => {
      expect(updateProfileMock).toHaveBeenCalledTimes(1);
    });

    client.removeQueries({
      queryKey: profileQueryKey(userId),
      exact: true,
    });

    await act(async () => {
      resolveUpdate(updatedProfile);
      await pendingUpdate;
    });

    expect(
      client.getQueryState(profileQueryKey(userId)),
    ).toBeUndefined();
  });

  it("AUTH-F078 preserves existing cached data after a failed update", async () => {
    const { client, Wrapper } = createTestClient();

    client.setQueryData(
      profileQueryKey(userId),
      profile,
    );

    updateProfileMock.mockRejectedValue(
      new Error("Update failed"),
    );

    const { result } = renderHook(
      () => useUpdateProfile(userId),
      { wrapper: Wrapper },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          preferredLocation: "Negombo",
        }),
      ).rejects.toThrow("Update failed");
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(
      client.getQueryData(profileQueryKey(userId)),
    ).toEqual(profile);
  });
});
