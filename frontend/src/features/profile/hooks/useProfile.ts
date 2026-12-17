
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getOwnProfile,
  updateOwnProfile,
} from "../../auth/services/auth.service";

import type {
  UpdateProfileInput,
} from "../../auth/types/auth-api.types";

export const profileQueryKey = (
  userId: string,
) => ["profile", "me", userId] as const;

export function useProfile(
  userId: string,
) {
  return useQuery({
    queryKey: profileQueryKey(userId),

    queryFn: ({ signal }) =>
      getOwnProfile(signal),

    enabled: Boolean(userId),
  });
}

export function useUpdateProfile(
  userId: string,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (
      input: UpdateProfileInput,
    ) => updateOwnProfile(input),

    onSuccess: async (profile) => {
      const key = profileQueryKey(userId);

      await queryClient.cancelQueries({
        queryKey: key,
        exact: true,
      });

      if (queryClient.getQueryState(key)) {
        queryClient.setQueryData(
          key,
          profile,
        );
      }
    },
  });
}
