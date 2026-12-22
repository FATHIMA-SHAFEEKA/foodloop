import {
  describe,
  expect,
  it,
} from "vitest";

import {
  ApiError,
} from "../../src/services/api-error";

import {
  getPasswordChangeError,
  hasPasswordChangeNotice,
} from "../../src/features/auth/utils/password-change-feedback";

describe("Account security password change feedback", () => {
  it("SEC-F-Q001: explains rejected credentials or session", () => {
    const error = new ApiError({
      kind: "authentication",
      code: "INVALID_CREDENTIALS",
      message: "Unauthorized",
      status: 401,
    });

    expect(
      getPasswordChangeError(error),
    ).toContain("current password");
  });

  it("SEC-F-Q002: explains authorization failures", () => {
    const error = new ApiError({
      kind: "authorization",
      code: "FORBIDDEN",
      message: "Forbidden",
      status: 403,
    });

    expect(
      getPasswordChangeError(error),
    ).toContain("sign in again");
  });

  it("SEC-F-Q003: explains rate limiting", () => {
    const error = new ApiError({
      kind: "rate-limit",
      code: "RATE_LIMITED",
      message: "Rate limited",
      status: 429,
    });

    expect(
      getPasswordChangeError(error),
    ).toContain("try again later");
  });

  it("SEC-F-Q004: explains validation failures", () => {
    const error = new ApiError({
      kind: "validation",
      code: "VALIDATION_ERROR",
      message: "Invalid request",
      status: 400,
    });

    expect(
      getPasswordChangeError(error),
    ).toContain("password information");
  });

  it("SEC-F-Q005: treats network failures as uncertain", () => {
    const error = new ApiError({
      kind: "network",
      code: "NETWORK_ERROR",
      message: "Network failure",
    });

    expect(
      getPasswordChangeError(error),
    ).toContain("Unable to confirm");
  });

  it("SEC-F-Q006: does not claim success after a server failure", () => {
    const error = new ApiError({
      kind: "server",
      code: "INTERNAL_ERROR",
      message: "Internal server failure",
      status: 500,
    });

    expect(
      getPasswordChangeError(error),
    ).toContain("Unable to confirm");
  });

  it("SEC-F-Q007: does not expose unexpected error details", () => {
    const error = new Error(
      "Simulated private internal detail",
    );

    expect(
      getPasswordChangeError(error),
    ).not.toContain(
      "Simulated private internal detail",
    );
  });

  it("SEC-F-Q008: recognizes the password change notice", () => {
    expect(
      hasPasswordChangeNotice("?passwordChanged=1"),
    ).toBe(true);
  });

  it("SEC-F-Q009: ordinary sign-in does not show the notice", () => {
    expect(
      hasPasswordChangeNotice(""),
    ).toBe(false);
  });

  it("SEC-F-Q010: ignores unsupported notice values", () => {
    expect(
      hasPasswordChangeNotice("?passwordChanged=0"),
    ).toBe(false);

    expect(
      hasPasswordChangeNotice("?passwordChanged=true"),
    ).toBe(false);
  });
});
