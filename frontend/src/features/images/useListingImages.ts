import {
  useQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import {
  getListingImages,
  uploadListingImage,
  removeListingImage,
} from "./image.service";

export const imageKeys = {
  listing: (userId: string, listingId: string) =>
    ["listing-images", userId, listingId] as const,
};

export function useListingImages(
  userId: string,
  listingId: string,
) {
  return useQuery({
    queryKey: imageKeys.listing(userId, listingId),
    queryFn: ({ signal }) =>
      getListingImages(listingId, signal),
    enabled: Boolean(userId && listingId),
    staleTime: 30_000,
    retry: false,
    refetchInterval: false,
    refetchIntervalInBackground: false,
  });
}

export function useUploadListingImage(
  userId: string,
  listingId: string,
) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (input: {
      file: File;
      altText: string;
    }) =>
      uploadListingImage(
        listingId,
        input.file,
        input.altText,
      ),
    retry: false,
    onSettled: () =>
      client.invalidateQueries({
        queryKey: imageKeys.listing(userId, listingId),
      }),
  });
}

export function useRemoveListingImage(
  userId: string,
  listingId: string,
) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (imageId: string) =>
      removeListingImage(listingId, imageId),
    retry: false,
    onSettled: () =>
      client.invalidateQueries({
        queryKey: imageKeys.listing(userId, listingId),
      }),
  });
}
