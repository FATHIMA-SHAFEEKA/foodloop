
import {
  afterEach,
  describe,
  expect,
  it,
} from "vitest";

import type { AxiosAdapter } from "axios";

import {
  apiClient,
  setCsrfToken,
  clearCsrfToken,
} from "../../src/services/api-client";

const originalAdapter = apiClient.defaults.adapter;

afterEach(() => {
  clearCsrfToken();
  apiClient.defaults.adapter = originalAdapter;
});

const mockAdapter: AxiosAdapter = async (config) => ({
  data: {
    success: true,
    data: {},
  },
  status: 200,
  statusText: "OK",
  headers: {},
  config,
});

describe("API client", () => {
  it("uses the expected API configuration", () => {
    expect(apiClient.defaults.baseURL).toBe("/api/v1");
    expect(apiClient.defaults.timeout).toBe(10_000);
    expect(apiClient.defaults.withCredentials).toBe(true);
    expect(apiClient.defaults.allowAbsoluteUrls).toBe(false);
  });

  it("does not attach CSRF tokens to GET requests", async () => {
    apiClient.defaults.adapter = mockAdapter;

    setCsrfToken("test-csrf-token");

    const response = await apiClient.get("/health");

    expect(
      response.config.headers.get("X-CSRF-Token"),
    ).toBeUndefined();
  });

  it.each(["POST", "PUT", "PATCH", "DELETE"])(
    "attaches CSRF tokens to %s requests",
    async (method) => {
      apiClient.defaults.adapter = mockAdapter;

      setCsrfToken("test-csrf-token");

      const response = await apiClient.request({
        method,
        url: "/test",
      });

      expect(
        response.config.headers.get("X-CSRF-Token"),
      ).toBe("test-csrf-token");
    },
  );

  it("does not attach a token when none exists", async () => {
    apiClient.defaults.adapter = mockAdapter;

    clearCsrfToken();

    const response = await apiClient.post("/test", {});

    expect(
      response.config.headers.get("X-CSRF-Token"),
    ).toBeUndefined();
  });

  it("removes the stored token when cleared", async () => {
    apiClient.defaults.adapter = mockAdapter;

    setCsrfToken("test-csrf-token");
    clearCsrfToken();

    const response = await apiClient.post("/test", {});

    expect(
      response.config.headers.get("X-CSRF-Token"),
    ).toBeUndefined();
  });
});
