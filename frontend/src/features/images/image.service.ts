import { z } from "zod";
import { apiClient } from "../../services/api-client";

const imageSchema = z.object({
  id: z.uuid(),
  imageUrl: z.string(),
  altText: z.string().nullable(),
  sortOrder: z.number().int().nonnegative(),
  createdAt: z.iso.datetime({ offset: true }),
});

const imagesResponse = z.object({
  success: z.literal(true),
  data: z.array(imageSchema),
});

const uploadResponse = z.object({
  success: z.literal(true),
  data: imageSchema,
});

export type ListingImage = z.infer<typeof imageSchema>;

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_IMAGES = 5;

export const IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

function imagesPath(listingId: string) {
  return `/listings/${encodeURIComponent(listingId)}/images`;
}

export function imageContentUrl(
  listingId: string,
  imageId: string,
) {
  return `/api/v1${imagesPath(listingId)}/${encodeURIComponent(imageId)}/content`;
}

export async function getListingImages(
  listingId: string,
  signal?: AbortSignal,
) {
  const response = await apiClient.get(
    imagesPath(listingId),
    { signal },
  );

  return imagesResponse.parse(response.data).data;
}

export async function uploadListingImage(
  listingId: string,
  file: File,
  altText: string,
) {
  const body = new FormData();

  body.append("image", file);

  if (altText.trim()) {
    body.append("altText", altText.trim());
  }

  const response = await apiClient.post(
    imagesPath(listingId),
    body,
    { timeout: 60_000 },
  );

  return uploadResponse.parse(response.data).data;
}

export async function removeListingImage(
  listingId: string,
  imageId: string,
) {
  await apiClient.delete(
    `${imagesPath(listingId)}/${encodeURIComponent(imageId)}`,
  );
}
