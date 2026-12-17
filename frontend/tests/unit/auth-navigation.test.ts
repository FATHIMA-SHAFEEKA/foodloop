import {
  describe,
  expect,
  it,
} from "vitest";

import {
  getDashboardPath,
  getPostLoginPath,
} from "../../src/features/auth/utils/auth-navigation";

import {
  ROUTES,
} from "../../src/app/route-paths";

describe("Authentication navigation", () => {
  it("AUTH-F059 returns the correct dashboard for each role", () => {
    expect(
      getDashboardPath("DONOR"),
    ).toBe(ROUTES.DONOR.DASHBOARD);

    expect(
      getDashboardPath("RECEIVER"),
    ).toBe(ROUTES.RECEIVER.DASHBOARD);
  });

  it("AUTH-F060 falls back when navigation state is absent or malformed", () => {
    const invalidStates = [
      undefined,
      null,
      "invalid",
      {},
      { from: null },
      { from: {} },
      { from: { pathname: 123 } },
    ];

    for (const state of invalidStates) {
      expect(
        getPostLoginPath("DONOR", state),
      ).toBe(ROUTES.DONOR.DASHBOARD);
    }
  });

  it("AUTH-F061 preserves authorized role-specific paths and query strings", () => {
    expect(
      getPostLoginPath("DONOR", {
        from: {
          pathname: ROUTES.DONOR.LISTINGS,
          search: "?status=active",
        },
      }),
    ).toBe(
      `${ROUTES.DONOR.LISTINGS}?status=active`,
    );

    expect(
      getPostLoginPath("RECEIVER", {
        from: {
          pathname: ROUTES.RECEIVER.BROWSE,
          search: "?category=bakery",
        },
      }),
    ).toBe(
      `${ROUTES.RECEIVER.BROWSE}?category=bakery`,
    );
  });

  it("AUTH-F062 allows shared account routes for both roles", () => {
    for (
      const role of ["DONOR", "RECEIVER"] as const
    ) {
      expect(
        getPostLoginPath(role, {
          from: {
            pathname: ROUTES.PROFILE,
          },
        }),
      ).toBe(ROUTES.PROFILE);

      expect(
        getPostLoginPath(role, {
          from: {
            pathname: ROUTES.NOTIFICATIONS,
          },
        }),
      ).toBe(ROUTES.NOTIFICATIONS);
    }
  });

  it("AUTH-F063 rejects external and unauthorized destinations", () => {
    const invalidPaths = [
      "https://example.test",
      "//example.test",
      "/unknown",
      "/login",
      "/register",
      ROUTES.RECEIVER.DASHBOARD,
      ROUTES.RECEIVER.BROWSE,
    ];

    for (const pathname of invalidPaths) {
      expect(
        getPostLoginPath("DONOR", {
          from: { pathname },
        }),
      ).toBe(ROUTES.DONOR.DASHBOARD);
    }

    expect(
      getPostLoginPath("RECEIVER", {
        from: {
          pathname: ROUTES.DONOR.LISTINGS,
        },
      }),
    ).toBe(ROUTES.RECEIVER.DASHBOARD);
  });

  it("AUTH-F064 removes malformed query strings", () => {
    const invalidSearchValues = [
      "status=active",
      "?status=active#fragment",
      "?status=active\r\n",
      123,
      null,
    ];

    for (const search of invalidSearchValues) {
      expect(
        getPostLoginPath("DONOR", {
          from: {
            pathname: ROUTES.DONOR.LISTINGS,
            search,
          },
        }),
      ).toBe(ROUTES.DONOR.LISTINGS);
    }
  });
});