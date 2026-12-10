export interface HealthResponse {
  success: true;
  data: {
    status: "ok";
  };
}

const REQUEST_TIMEOUT_MS = 5000;

function isHealthResponse(value: unknown): value is HealthResponse {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  if (!("success" in value) || value.success !== true) {
    return false;
  }

  if (!("data" in value)) {
    return false;
  }

  const data = value.data;

  return (
    typeof data === "object" &&
    data !== null &&
    "status" in data &&
    data.status === "ok"
  );
}

export async function getHealth(
  signal?: AbortSignal
): Promise<HealthResponse> {
  const timeoutSignal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);

  const requestSignal = signal
    ? AbortSignal.any([signal, timeoutSignal])
    : timeoutSignal;

  const response = await fetch("/api/v1/health", {
    signal: requestSignal,
  });

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status}`);
  }

  const data: unknown = await response.json();

  if (!isHealthResponse(data)) {
    throw new Error("Invalid health API response.");
  }

  return data;
}