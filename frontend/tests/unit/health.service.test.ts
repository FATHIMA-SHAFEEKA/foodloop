
import { describe, expect, it, vi } from "vitest";

import { apiClient } from "../../src/services/api-client";
import { getHealth } from "../../src/services/health.service";

describe("Health service", () => {
  it("accepts a valid health response", async () => {
    vi.spyOn(apiClient, "get").mockResolvedValue({
      data: {
        success: true,
        data: {
          status: "ok",
        },
      },
    });

    await expect(getHealth()).resolves.toEqual({
      success: true,
      data: {
        status: "ok",
      },
    });
  });

  it("rejects an invalid health response", async () => {
    vi.spyOn(apiClient, "get").mockResolvedValue({
      data: {
        success: true,
        data: {
          status: "unknown",
        },
      },
    });

    await expect(getHealth()).rejects.toMatchObject({
      code: "INVALID_API_RESPONSE",
      kind: "unexpected",
    });
  });

  it("rejects malformed response data", async () => {
    vi.spyOn(apiClient, "get").mockResolvedValue({
      data: null,
    });

    await expect(getHealth()).rejects.toMatchObject({
      code: "INVALID_API_RESPONSE",
    });
  });

  it("preserves the request cancellation signal", async () => {
    const controller = new AbortController();

    const request = vi
      .spyOn(apiClient, "get")
      .mockResolvedValue({
        data: {
          success: true,
          data: {
            status: "ok",
          },
        },
      });

    await getHealth(controller.signal);

    expect(request).toHaveBeenCalledWith(
      "/health",
      {
        signal: controller.signal,
        timeout: 5000,
      },
    );
  });
});
