import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  apiClient,
} from "../../src/services/api-client";

import {
  ApiError,
} from "../../src/services/api-error";

import {
  registerAccount,
  loginAccount,
  getCurrentAccount,
  getCsrfToken,
  logoutAccount,
  getOwnProfile,
  updateOwnProfile,
} from "../../src/features/auth/services/auth.service";

import type {
  RegisterInput,
  LoginInput,
  UpdateProfileInput,
} from "../../src/features/auth/types/auth-api.types";

const user = {
  id: "550e8400-e29b-41d4-a716-446655440000",
  email: "receiver@example.test",
  role: "RECEIVER" as const,
};

const registrationProfile = {
  displayName: "Test Receiver",
  phone: null,
  organizationName: null,
  organizationType: null,
};

const profile = {
  ...registrationProfile,
  preferredLocation: "Colombo",
  profileImageUrl: null,
};

const account = {
  ...user,
  profile,
};

const registerInput: RegisterInput = {
  email: user.email,
  password: "FoodLoop-Test-Password-2026!",
  displayName: "Test Receiver",
  role: "RECEIVER",
};

const loginInput: LoginInput = {
  email: user.email,
  password: registerInput.password,
};

const csrfToken = "a".repeat(64);

function success<T>(data: T) {
  return {
    data: {
      success: true,
      data,
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Authentication API services", () => {
  it(
    "AUTH-F001: registers an account using the correct endpoint",
    async () => {
      const registeredAccount = {
        ...user,
        profile: registrationProfile,
      };

      const request = vi
        .spyOn(apiClient, "post")
        .mockResolvedValue(
          success(registeredAccount),
        );

      await expect(
        registerAccount(registerInput),
      ).resolves.toEqual(registeredAccount);

      expect(request).toHaveBeenCalledWith(
        "/auth/register",
        registerInput,
      );
    },
  );

  it(
    "AUTH-F002: authenticates a receiver",
    async () => {
      const request = vi
        .spyOn(apiClient, "post")
        .mockResolvedValue(success(user));

      await expect(
        loginAccount(loginInput),
      ).resolves.toEqual(user);

      expect(request).toHaveBeenCalledWith(
        "/auth/login",
        loginInput,
      );
    },
  );

  it(
    "AUTH-F003: accepts a valid donor identity",
    async () => {
      const donor = {
        ...user,
        role: "DONOR",
      };

      vi.spyOn(apiClient, "post")
        .mockResolvedValue(success(donor));

      await expect(
        loginAccount(loginInput),
      ).resolves.toEqual(donor);
    },
  );

  it(
    "AUTH-F004: rejects unsupported account roles",
    async () => {
      vi.spyOn(apiClient, "post")
        .mockResolvedValue(
          success({
            ...user,
            role: "ADMIN",
          }),
        );

      await expect(
        loginAccount(loginInput),
      ).rejects.toMatchObject({
        code: "INVALID_API_RESPONSE",
        kind: "unexpected",
      });
    },
  );

  it(
    "AUTH-F005: rejects malformed account identities",
    async () => {
      vi.spyOn(apiClient, "post")
        .mockResolvedValue(
          success({
            ...user,
            id: "invalid-id",
          }),
        );

      await expect(
        loginAccount(loginInput),
      ).rejects.toMatchObject({
        code: "INVALID_API_RESPONSE",
      });
    },
  );

  it(
    "AUTH-F006: removes unexpected response fields",
    async () => {
      vi.spyOn(apiClient, "post")
        .mockResolvedValue(
          success({
            ...user,
            passwordHash: "unexpected-field",
            sessionToken: "unexpected-token",
          }),
        );

      const result =
        await loginAccount(loginInput);

      expect(result).toEqual(user);

      expect(result).not.toHaveProperty(
        "passwordHash",
      );

      expect(result).not.toHaveProperty(
        "sessionToken",
      );
    },
  );

  it(
    "AUTH-F007: retrieves the current account",
    async () => {
      const request = vi
        .spyOn(apiClient, "get")
        .mockResolvedValue(success(account));

      await expect(
        getCurrentAccount(),
      ).resolves.toEqual(account);

      expect(request).toHaveBeenCalledWith(
        "/auth/me",
        {
          signal: undefined,
        },
      );
    },
  );

  it(
    "AUTH-F008: accepts a nullable account profile",
    async () => {
      const accountWithoutProfile = {
        ...user,
        profile: null,
      };

      vi.spyOn(apiClient, "get")
        .mockResolvedValue(
          success(accountWithoutProfile),
        );

      await expect(
        getCurrentAccount(),
      ).resolves.toEqual(
        accountWithoutProfile,
      );
    },
  );

  it(
    "AUTH-F009: forwards session cancellation signals",
    async () => {
      const controller =
        new AbortController();

      const request = vi
        .spyOn(apiClient, "get")
        .mockResolvedValue(success(account));

      await getCurrentAccount(
        controller.signal,
      );

      expect(request).toHaveBeenCalledWith(
        "/auth/me",
        {
          signal: controller.signal,
        },
      );
    },
  );

  it(
    "AUTH-F010: retrieves a valid CSRF token",
    async () => {
      const request = vi
        .spyOn(apiClient, "get")
        .mockResolvedValue(
          success({ csrfToken }),
        );

      await expect(
        getCsrfToken(),
      ).resolves.toEqual({
        csrfToken,
      });

      expect(request).toHaveBeenCalledWith(
        "/auth/csrf-token",
        {
          signal: undefined,
        },
      );
    },
  );

  it(
    "AUTH-F011: rejects malformed CSRF tokens",
    async () => {
      vi.spyOn(apiClient, "get")
        .mockResolvedValue(
          success({
            csrfToken: "invalid-token",
          }),
        );

      await expect(
        getCsrfToken(),
      ).rejects.toMatchObject({
        code: "INVALID_API_RESPONSE",
      });
    },
  );

  it(
    "AUTH-F012: accepts successful logout",
    async () => {
      const request = vi
        .spyOn(apiClient, "post")
        .mockResolvedValue({
          status: 204,
          data: "",
        });

      await expect(
        logoutAccount(),
      ).resolves.toBeUndefined();

      expect(request).toHaveBeenCalledWith(
        "/auth/logout",
      );
    },
  );

  it(
    "AUTH-F013: rejects unexpected logout responses",
    async () => {
      vi.spyOn(apiClient, "post")
        .mockResolvedValue({
          status: 200,
          data: {},
        });

      await expect(
        logoutAccount(),
      ).rejects.toMatchObject({
        code: "INVALID_API_RESPONSE",
      });
    },
  );

  it(
    "AUTH-F014: retrieves the authenticated profile",
    async () => {
      const request = vi
        .spyOn(apiClient, "get")
        .mockResolvedValue(success(profile));

      await expect(
        getOwnProfile(),
      ).resolves.toEqual(profile);

      expect(request).toHaveBeenCalledWith(
        "/users/me/profile",
        {
          signal: undefined,
        },
      );
    },
  );

  it(
    "AUTH-F015: submits permitted profile updates",
    async () => {
      const input: UpdateProfileInput = {
        displayName: "Updated Receiver",
        preferredLocation: "Negombo",
        phone: null,
      };

      const updatedProfile = {
        ...profile,
        ...input,
      };

      const request = vi
        .spyOn(apiClient, "patch")
        .mockResolvedValue(
          success(updatedProfile),
        );

      await expect(
        updateOwnProfile(input),
      ).resolves.toEqual(updatedProfile);

      expect(request).toHaveBeenCalledWith(
        "/users/me/profile",
        input,
      );
    },
  );

  it(
    "AUTH-F016: preserves normalized API errors",
    async () => {
      const error = new ApiError({
        kind: "authentication",
        code: "INVALID_CREDENTIALS",
        message: "Invalid email or password.",
        status: 401,
      });

      vi.spyOn(apiClient, "post")
        .mockRejectedValue(error);

      await expect(
        loginAccount(loginInput),
      ).rejects.toBe(error);
    },
  );
});