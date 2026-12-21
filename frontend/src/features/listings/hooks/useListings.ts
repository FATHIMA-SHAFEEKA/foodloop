import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import * as service from "../services/listing.service";

import type {
  DiscoveryQuery,
  OwnedListingQuery,
  PaginationQuery,
} from "../types/listing.types";

import type {
  CreateListingInput,
  EditListingInput,
} from "../schemas/listing-input.schemas";

export const listingKeys = {
  root: ["listings"] as const,
  user: (userId: string) =>
    ["listings", userId] as const,
  categories: (userId: string) =>
    ["listings", userId, "categories"] as const,
  donorDashboard: (userId: string) =>
    ["listings", userId, "donor-dashboard"] as const,
  receiverDashboard: (userId: string) =>
    ["listings", userId, "receiver-dashboard"] as const,
  owned: (userId: string, params: OwnedListingQuery) =>
    ["listings", userId, "owned", params] as const,
  discovery: (userId: string, params: DiscoveryQuery) =>
    ["listings", userId, "discovery", params] as const,
  ownedDetail: (userId: string, id: string) =>
    ["listings", userId, "owned-detail", id] as const,
  publicDetail: (userId: string, id: string) =>
    ["listings", userId, "public-detail", id] as const,
  claims: (
    userId: string,
    id: string,
    params: PaginationQuery,
  ) => ["listings", userId, "claims", id, params] as const,
};

export function useCategories(userId: string) {
  return useQuery({
    queryKey: listingKeys.categories(userId),
    queryFn: ({ signal }) => service.getCategories(signal),
    enabled: Boolean(userId),
    // M4 expiry synchronization
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
  });
}

export function useDonorDashboard(userId: string) {
  return useQuery({
    queryKey: listingKeys.donorDashboard(userId),
    queryFn: ({ signal }) => service.getDonorDashboard(signal),
    enabled: Boolean(userId),
    // M4 expiry synchronization
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
  });
}

export function useReceiverDashboard(userId: string) {
  return useQuery({
    queryKey: listingKeys.receiverDashboard(userId),
    queryFn: ({ signal }) => service.getReceiverDashboard(signal),
    enabled: Boolean(userId),
    // M4 expiry synchronization
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
  });
}

export function useOwnedListings(
  userId: string,
  params: OwnedListingQuery = {},
) {
  return useQuery({
    queryKey: listingKeys.owned(userId, params),
    queryFn: ({ signal }) => service.getOwnedListings(params, signal),
    enabled: Boolean(userId),
    // M4 expiry synchronization
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
  });
}

export function useBrowseListings(
  userId: string,
  params: DiscoveryQuery = {},
) {
  return useQuery({
    queryKey: listingKeys.discovery(userId, params),
    queryFn: ({ signal }) => service.browseListings(params, signal),
    enabled: Boolean(userId),
    // M4 expiry synchronization
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
  });
}

export function useOwnedListing(userId: string, id: string) {
  return useQuery({
    queryKey: listingKeys.ownedDetail(userId, id),
    queryFn: ({ signal }) => service.getOwnedListing(id, signal),
    enabled: Boolean(userId && id),
    // M4 expiry synchronization
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
  });
}

export function usePublicListing(userId: string, id: string) {
  return useQuery({
    queryKey: listingKeys.publicDetail(userId, id),
    queryFn: ({ signal }) => service.getPublicListing(id, signal),
    enabled: Boolean(userId && id),
    // M4 expiry synchronization
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
  });
}

export function useAssociatedClaims(
  userId: string,
  id: string,
  params: PaginationQuery = {},
) {
  return useQuery({
    queryKey: listingKeys.claims(userId, id, params),
    queryFn: ({ signal }) =>
      service.getAssociatedClaims(id, params, signal),
    enabled: Boolean(userId && id),
    // M4 expiry synchronization
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
  });
}

export function usePublishListing(userId: string) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: ({
      input,
      key,
    }: {
      input: CreateListingInput;
      key: string;
    }) => service.publishListing(input, key),

    retry: false,

    onSuccess: () =>
      client.invalidateQueries({
        queryKey: listingKeys.user(userId),
      }),
  });
}

export function useEditListing(userId: string) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      input,
      key,
    }: {
      id: string;
      input: EditListingInput;
      key: string;
    }) => service.editListing(id, input, key),

    retry: false,

    onSuccess: () =>
      client.invalidateQueries({
        queryKey: listingKeys.user(userId),
      }),
  });
}

export function useCancelListing(userId: string) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      key,
    }: {
      id: string;
      key: string;
    }) => service.cancelListing(id, key),

    retry: false,

    onSuccess: () =>
      client.invalidateQueries({
        queryKey: listingKeys.user(userId),
      }),
  });
}
