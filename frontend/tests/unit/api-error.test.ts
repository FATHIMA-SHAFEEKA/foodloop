
import { describe, expect, it } from "vitest";
import { AxiosError, CanceledError } from "axios";
import { AxiosHeaders } from "axios";

import {
  ApiError,
  normalizeApiError,
} from "../../src/services/api-error";

describe("normalizeApiError", () => {
  it("preserves an existing ApiError", () => {
    const original = new ApiError({
      kind: "conflict",
      code: "INVENTORY_CONFLICT",
      message: "Quantity is no longer available.",
      status: 409,
    });

    expect(normalizeApiError(original)).toBe(original);
  });

  it("normalizes cancelled requests", () => {
    const error = new CanceledError();

    const result = normalizeApiError(error);

    expect(result.kind).toBe("cancelled");
    expect(result.code).toBe("REQUEST_CANCELLED");
  });

  it("normalizes network failures", () => {
    const error = new AxiosError(
      "Network Error",
      "ERR_NETWORK",
    );

    const result = normalizeApiError(error);

    expect(result.kind).toBe("network");
    expect(result.code).toBe("NETWORK_ERROR");
  });

  it("normalizes request timeouts", () => {
    const error = new AxiosError(
      "Timeout",
      "ECONNABORTED",
    );

    const result = normalizeApiError(error);

    expect(result.kind).toBe("timeout");
    expect(result.code).toBe("REQUEST_TIMEOUT");
  });

  it("handles unknown errors safely", () => {
    const error = new Error(
      "Internal implementation details",
    );

    const result = normalizeApiError(error);

    expect(result.kind).toBe("unexpected");
    expect(result.code).toBe("UNEXPECTED_ERROR");

    expect(result.message).not.toContain(
      "Internal implementation details",
    );
  });
});


describe("HTTP response error normalization", () => {
  const cases = [
    [400, "validation"],
    [401, "authentication"],
    [403, "authorization"],
    [404, "not-found"],
    [409, "conflict"],
    [422, "validation"],
    [429, "rate-limit"],
    [500, "server"],
    [503, "server"],
  ] as const;

  it.each(cases)(
    "maps HTTP %i to %s",
    (status, expectedKind) => {
      const error = new AxiosError(
        "Request failed",
        "ERR_BAD_RESPONSE",
        undefined,
        undefined,
        {
          status,
          statusText: "Request failed",
          data: {
            success: false,
            error: {
              code: "TEST_ERROR",
              message: "Sensitive internal information",
            },
          },
          headers: {},
          config: {
            headers: new AxiosHeaders(),
          },
        },
      );

      const result = normalizeApiError(error);

      expect(result.kind).toBe(expectedKind);
      expect(result.status).toBe(status);
      expect(result.code).toBe("TEST_ERROR");

      expect(result.message).not.toContain(
        "Sensitive internal information",
      );
    },
  );

  it("uses a fallback code for invalid error envelopes", () => {
    const error = new AxiosError(
      "Request failed",
      "ERR_BAD_RESPONSE",
      undefined,
      undefined,
      {
        status: 500,
        statusText: "Internal Server Error",
        data: "<html>Unexpected server response</html>",
        headers: {},
        config: {
          headers: new AxiosHeaders(),
        },
      },
    );

    expect(
      normalizeApiError(error).code,
    ).toBe("HTTP_500");
  });
});
