
import { z } from "zod";
import { apiClient } from "./api-client";
import { ApiError } from "./api-error";

const healthResponseSchema = z.object({
  success: z.literal(true),

  data: z.object({
    status: z.literal("ok"),
  }),
});

export type HealthResponse =
  z.infer<typeof healthResponseSchema>;

export async function getHealth(
  signal?: AbortSignal,
): Promise<HealthResponse> {
  const response = await apiClient.get<unknown>(
    "/health",
    {
      signal,
      timeout: 5000,
    },
  );

  const result = healthResponseSchema.safeParse(
    response.data,
  );

  if (!result.success) {
    throw new ApiError({
      kind: "unexpected",
      code: "INVALID_API_RESPONSE",
      message: "The server returned an unexpected response.",
    });
  }

  return result.data;
}
