import { useState } from "react";
import { ImageSquare } from "@phosphor-icons/react";
import {
  imageContentUrl,
  type ListingImage as ImageMetadata,
} from "./image.service";

export function ImagePlaceholder() {
  return (
    <div className="flex aspect-video items-center justify-center rounded-card bg-surface text-content-secondary">
      <div className="flex flex-col items-center gap-2">
        <ImageSquare size={32} aria-hidden="true" />
        <span className="text-caption">
          No photograph available
        </span>
      </div>
    </div>
  );
}

export function ListingImage({
  listingId,
  image,
}: {
  listingId: string;
  image: ImageMetadata;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return <ImagePlaceholder />;
  }

  return (
    <img
      src={imageContentUrl(listingId, image.id)}
      alt={image.altText ?? "Food listing photograph"}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className="aspect-video w-full rounded-card object-cover"
    />
  );
}
