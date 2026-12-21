import { useQuery } from "@tanstack/react-query";

import {
  getPersonalImpact,
} from "../services/impact.service";

export const impactKeys = {
  root: ["impact"] as const,

  user: (userId: string) =>
    ["impact", userId] as const,
};

export function usePersonalImpact(userId: string) {
  return useQuery({
    queryKey: impactKeys.user(userId),

    queryFn: ({ signal }) =>
      getPersonalImpact(signal),

    enabled: Boolean(userId),

    staleTime: 0,

    refetchInterval: 30000,

    refetchIntervalInBackground: false,
  });
}
