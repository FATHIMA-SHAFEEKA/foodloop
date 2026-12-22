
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
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

import {
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";

import {
  ProfilePage,
} from "../../src/pages/shared/ProfilePage";

import {
  AuthContext,
} from "../../src/features/auth/context/auth-context";

import {
  getOwnProfile,
  updateOwnProfile,
} from "../../src/features/auth/services/auth.service";

import type {
  AuthUser,
} from "../../src/features/auth/types/auth.types";

import type {
  UserProfile,
} from "../../src/features/auth/types/auth-api.types";

import {
  ApiError,
} from "../../src/services/api-error";

import {
  createAuthContextValue,
} from "../helpers/auth-context";

vi.mock(
  "../../src/features/auth/services/auth.service",
  () => ({
    getOwnProfile: vi.fn(),
    updateOwnProfile: vi.fn(),
  }),
);

const getProfileMock = vi.mocked(getOwnProfile);
const updateProfileMock = vi.mocked(updateOwnProfile);

const user: AuthUser = {
  id: "test-receiver",
  email: "receiver@example.test",
  role: "RECEIVER",
};

const profile: UserProfile = {
  displayName: "Demo Receiver",
  phone: "+94000000000",
  organizationName: "Demo Charity",
  organizationType: "Charity",
  preferredLocation: "Colombo",
  profileImageUrl: null,
};

const clients: QueryClient[] = [];

function renderProfile(account = user) {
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

  return render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider
        value={createAuthContextValue({
          status: "authenticated",
          user: account,
        })}
      >
        <ProfilePage />
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}

async function waitForProfile() {
  await screen.findByRole("heading", {
    name: "My profile",
  });
}

function getField(label: string) {
  return screen.getByLabelText(
    new RegExp(`^${label}\\s*\\*?$`, "i"),
  );
}

function fillField(label: string, value: string) {
  fireEvent.change(getField(label), {
    target: { value },
  });
}

function saveChanges() {
  fireEvent.click(
    screen.getByRole("button", {
      name: "Save changes",
    }),
  );
}

beforeEach(() => {
  vi.resetAllMocks();

  getProfileMock.mockResolvedValue(profile);
  updateProfileMock.mockResolvedValue(profile);
});

afterEach(() => {
  cleanup();

  for (const client of clients) {
    client.clear();
  }

  clients.length = 0;
});

describe("Profile page", () => {
  it("AUTH-F079 displays a loading state", async () => {
    let resolveProfile!: (
      value: UserProfile,
    ) => void;

    getProfileMock.mockReturnValue(
      new Promise<UserProfile>((resolve) => {
        resolveProfile = resolve;
      }),
    );

    renderProfile();

    expect(
      screen.getByText("Loading your profile..."),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(getProfileMock).toHaveBeenCalledTimes(1);
    });

    await act(async () => {
      resolveProfile(profile);
    });

    await waitForProfile();
  });

  it("AUTH-F080 renders existing profile information", async () => {
    renderProfile();
    await waitForProfile();

    expect(getField("Full name")).toHaveValue(
      profile.displayName,
    );

    expect(getField("Phone number")).toHaveValue(
      profile.phone,
    );

    expect(getField("Organization name")).toHaveValue(
      profile.organizationName,
    );

    expect(getField("Organization type")).toHaveValue(
      profile.organizationType,
    );

    expect(getField("Preferred location")).toHaveValue(
      profile.preferredLocation,
    );

    expect(
      screen.getByRole("button", {
        name: "Save changes",
      }),
    ).toBeDisabled();
  });

  it("AUTH-F081 keeps the email address read-only", async () => {
    renderProfile();
    await waitForProfile();

    expect(getField("Email address")).toHaveValue(
      user.email,
    );

    expect(
      getField("Email address"),
    ).toHaveAttribute("readonly");
  });

  it("AUTH-F082 displays the account role without an editable role control", async () => {
    renderProfile({
      ...user,
      role: "DONOR",
    });

    await waitForProfile();

    expect(
      screen.getByText("Donor account"),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("combobox"),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole("radio"),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByLabelText(/^Account role$/i),
    ).not.toBeInTheDocument();
  });

  it("AUTH-F083 allows editing and discarding changes", async () => {
    renderProfile();
    await waitForProfile();

    fillField("Full name", "Changed Name");

    expect(getField("Full name")).toHaveValue(
      "Changed Name",
    );

    expect(
      screen.getByRole("button", {
        name: "Save changes",
      }),
    ).toBeEnabled();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Discard changes",
      }),
    );

    expect(getField("Full name")).toHaveValue(
      profile.displayName,
    );

    expect(
      screen.getByRole("button", {
        name: "Save changes",
      }),
    ).toBeDisabled();

    expect(updateProfileMock).not.toHaveBeenCalled();
  });

  it("AUTH-F084 rejects invalid profile information", async () => {
    renderProfile();
    await waitForProfile();

    fillField("Full name", "");
    saveChanges();

    expect(
      await screen.findByText("Enter your full name."),
    ).toBeInTheDocument();

    expect(
      getField("Full name"),
    ).toHaveAttribute("aria-invalid", "true");

    expect(updateProfileMock).not.toHaveBeenCalled();
  });

  it("AUTH-F085 submits normalized updates and disables saving while pending", async () => {
    let resolveUpdate!: (
      value: UserProfile,
    ) => void;

    updateProfileMock.mockReturnValue(
      new Promise<UserProfile>((resolve) => {
        resolveUpdate = resolve;
      }),
    );

    renderProfile();
    await waitForProfile();

    fillField("Full name", "  Updated Receiver  ");
    saveChanges();

    const savingButton = await screen.findByRole(
      "button",
      { name: "Saving changes..." },
    );

    expect(savingButton).toBeDisabled();

    expect(getField("Full name")).toBeDisabled();

    expect(
      updateProfileMock,
    ).toHaveBeenCalledExactlyOnceWith({
      displayName: "Updated Receiver",
      phone: profile.phone,
      organizationName: profile.organizationName,
      organizationType: profile.organizationType,
      preferredLocation: profile.preferredLocation,
    });

    fireEvent.click(savingButton);

    expect(updateProfileMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveUpdate({
        ...profile,
        displayName: "Updated Receiver",
      });
    });

    await waitFor(() => {
      expect(
        screen.getByRole("button", {
          name: "Save changes",
        }),
      ).toBeDisabled();
    });
  });

  it("AUTH-F086 clears optional fields using null values", async () => {
    updateProfileMock.mockResolvedValue({
      ...profile,
      phone: null,
      organizationName: null,
      organizationType: null,
      preferredLocation: null,
    });

    renderProfile();
    await waitForProfile();

    fillField("Phone number", "");
    fillField("Organization name", "");
    fillField("Organization type", "");
    fillField("Preferred location", "");

    saveChanges();

    await waitFor(() => {
      expect(
        updateProfileMock,
      ).toHaveBeenCalledExactlyOnceWith({
        displayName: profile.displayName,
        phone: null,
        organizationName: null,
        organizationType: null,
        preferredLocation: null,
      });
    });

    expect(
      await screen.findByText("Your profile has been updated successfully.")
    ).toHaveTextContent(
      "Your profile has been updated successfully.",
    );
  });

  it("AUTH-F087 displays success feedback and updated profile information", async () => {
    updateProfileMock.mockResolvedValue({
      ...profile,
      displayName: "Updated Receiver",
    });

    renderProfile();
    await waitForProfile();

    fillField("Full name", "Updated Receiver");
    saveChanges();

    expect(
      await screen.findByText("Your profile has been updated successfully.")
    ).toHaveTextContent(
      "Your profile has been updated successfully.",
    );

    expect(
      screen.getByRole("heading", {
        name: "Updated Receiver",
      }),
    ).toBeInTheDocument();

    expect(getField("Full name")).toHaveValue(
      "Updated Receiver",
    );
  });

  it("AUTH-F088 displays safe update errors and preserves edits", async () => {
    updateProfileMock.mockRejectedValue(
      new ApiError({
        kind: "server",
        code: "INTERNAL_ERROR",
        status: 500,
        message: "Internal server detail",
      }),
    );

    renderProfile();
    await waitForProfile();

    fillField("Full name", "Changed Name");
    saveChanges();

    expect(
      await screen.findByRole("alert"),
    ).toHaveTextContent(
      "Unable to update your profile. Please try again.",
    );

    expect(
      screen.queryByText("Internal server detail"),
    ).not.toBeInTheDocument();

    expect(getField("Full name")).toHaveValue(
      "Changed Name",
    );

    expect(
      screen.getByRole("button", {
        name: "Save changes",
      }),
    ).toBeEnabled();
  });
});
