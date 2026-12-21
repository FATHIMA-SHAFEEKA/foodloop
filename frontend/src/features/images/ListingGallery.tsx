import { useAuth } from "../auth/hooks/useAuth";
import { useListingImages } from "./useListingImages";
import {
  ListingImage,
  ImagePlaceholder,
} from "./ListingImage";

export function ListingGallery({
  listingId,
  coverOnly = false,
}: {
  listingId: string;
  coverOnly?: boolean;
}) {
  const { state } = useAuth();

  const query = useListingImages(
    state.user?.id ?? "",
    listingId,
  );

  if (query.isPending) {
    return (
      <div
        role="status"
        className="aspect-video rounded-card bg-surface p-4 text-small"
      >
        Loading photographs...
      </div>
    );
  }

  if (query.isError || !query.data.length) {
    return <ImagePlaceholder />;
  }

  const images = coverOnly
    ? query.data.slice(0, 1)
    : query.data;

  return (
    <div
      className={
        coverOnly
          ? "w-full"
          : "grid gap-3 sm:grid-cols-2"
      }
    >
      {images.map((image) => (
        <ListingImage
          key={image.id}
          listingId={listingId}
          image={image}
        />
      ))}
    </div>
  );
}
