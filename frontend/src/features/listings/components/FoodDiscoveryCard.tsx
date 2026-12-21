import { ListingGallery } from "../../images/ListingGallery";
import { useCurrentTime } from "../hooks/useCurrentTime";
import { ROUTES } from "../../../app/route-paths";
import { Card } from "../../../components/ui/Card";
import type { ListingSummary } from "../types/listing.types";
import {
  dietaryLabels,
  formatDateTime,
  formatQuantity,
} from "../utils/listing-format";
import { ListingActionLink } from "./ListingActionLink";

export function FoodDiscoveryCard({
  listing,
}: {
  listing: ListingSummary;
}) {
  const now = useCurrentTime();

  const available =
    listing.availableQuantity > 0 &&
    new Date(listing.pickupDeadline).getTime() > now;

  return (
    <Card className="flex h-full min-w-0 flex-col gap-4">
      {available && <ListingGallery listingId={listing.id} coverOnly />}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-pill bg-brand-light px-3 py-1 text-caption font-semibold text-brand">
          {listing.category}
        </span>
        <span className="text-caption font-medium text-content-secondary">
          {dietaryLabels[listing.dietaryType]}
        </span>
      </div>

      <div className="min-w-0">
        <h2 className="break-words text-heading-2">{listing.title}</h2>
        <p className="mt-1 text-small text-content-secondary">
          By {listing.donorName}
        </p>
      </div>

      <div className="rounded-control bg-surface p-3">
        <p className="numeric text-number-md font-bold text-brand">
          {formatQuantity(listing.availableQuantity)}
        </p>
        <p className="text-caption text-content-secondary">
          Portions available
        </p>
      </div>

      <dl className="space-y-2 text-small">
        <div>
          <dt className="font-medium">Pickup area</dt>
          <dd className="break-words text-content-secondary">
            {listing.publicLocation}
          </dd>
        </div>
        <div>
          <dt className="font-medium">Pickup deadline</dt>
          <dd className="text-content-secondary">
            {formatDateTime(listing.pickupDeadline)}
          </dd>
        </div>
      </dl>

      {!available && (
        <p className="text-small font-medium text-error">
          This listing may no longer be available.
        </p>
      )}

      <div className="mt-auto">
        <ListingActionLink
          primary
          to={`${ROUTES.RECEIVER.BROWSE}/${listing.id}`}
        >
          View food details
        </ListingActionLink>
      </div>
    </Card>
  );
}
