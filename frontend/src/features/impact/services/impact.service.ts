import { apiClient } from "../../../services/api-client";

import {
  personalImpactResponseSchema,
} from "../schemas/impact.schemas";

export async function getPersonalImpact(
  signal?: AbortSignal,
) {
  const response = await apiClient.get(
    "/impact/me",
    { signal },
  );

  return personalImpactResponseSchema.parse(
    response.data,
  ).data;
}
