import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import type {
  QueryClient,
} from "@tanstack/react-query";

import { recoverableClaim } from "../utils/pending-claim";
import * as service from "../services/claim.service";

import {
  listingKeys,
} from "../../listings/hooks/useListings";

import type {
  ClaimHistoryQuery,
} from "../types/claim.types";

import type {
  CreateClaimRequest,
  VerifyPickupRequest,
} from "../schemas/claim-input.schemas";

export const claimKeys = {
  root: ["claims"] as const,

  user: (userId: string) =>
    ["claims", userId] as const,

  history: (
    userId: string,
    params: ClaimHistoryQuery,
  ) => ["claims", userId, "history", params] as const,

  detail: (
    userId: string,
    id: string,
  ) => ["claims", userId, "detail", id] as const,

  pickup: (
    userId: string,
    id: string,
  ) => ["claims", userId, "pickup", id] as const,
};

async function refreshClaimData(
  client: QueryClient,
  userId: string,
) {
  await Promise.allSettled([
    client.invalidateQueries({
      queryKey: claimKeys.user(userId),
    }),

    client.invalidateQueries({
      queryKey: listingKeys.user(userId),
    }),
  ]);
}

export function useOwnClaims(
  userId: string,
  params: ClaimHistoryQuery = {},
) {
  return useQuery({
    queryKey: claimKeys.history(userId, params),

    queryFn: ({ signal }) =>
      service.getOwnClaims(params, signal),

    enabled: Boolean(userId),
    // M4 expiry synchronization
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
    staleTime: 0,
  });
}

export function useClaimDetails(
  userId: string,
  id: string,
) {
  return useQuery({
    queryKey: claimKeys.detail(userId, id),

    queryFn: ({ signal }) =>
      service.getClaimDetails(id, signal),

    enabled: Boolean(userId && id),
    // M4 expiry synchronization
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
    staleTime: 0,
  });
}

export function usePickupInformation(
  userId: string,
  id: string,
  enabled = false,
) {
  return useQuery({
    queryKey: claimKeys.pickup(userId, id),

    queryFn: ({ signal }) =>
      service.getPickupInformation(id, signal),

    enabled: Boolean(userId && id && enabled),

    staleTime: 0,
    gcTime: 0,

    retry: false,

    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
}

export function useCreateClaim(userId: string) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: ({
      input,
      key,
    }: {
      input: CreateClaimRequest;
      key: string;
    }) => recoverableClaim(userId, "reserve", input.listingId, key, input, () => service.createClaim(input, key)),

    retry: false,

    onSettled: () => {
      void refreshClaimData(client, userId);
    },
  });
}

export function useCancelClaim(userId: string) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      key,
    }: {
      id: string;
      key: string;
    }) => recoverableClaim(userId, "cancel", id, key, undefined, () => service.cancelClaim(id, key)),

    retry: false,

    onSuccess: async (_, variables) => {
      const queryKey = claimKeys.pickup(
        userId,
        variables.id,
      );

      await client.cancelQueries({ queryKey });
      client.removeQueries({ queryKey });
    },

    onSettled: () => {
      void refreshClaimData(client, userId);
    },
  });
}

export function useVerifyPickup(userId: string) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: VerifyPickupRequest) =>
      service.verifyPickup(input),

    retry: false,
    gcTime: 0,

    onSettled: () => {
      void refreshClaimData(client, userId);
    },
  });
}

export function useConfirmCollection(
  userId: string,
) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      key,
    }: {
      id: string;
      key: string;
    }) => recoverableClaim(userId, "collect", id, key, undefined, () => service.confirmCollection(id, key)),

    retry: false,

    onSettled: () => {
      void refreshClaimData(client, userId);
    },
  });
}
