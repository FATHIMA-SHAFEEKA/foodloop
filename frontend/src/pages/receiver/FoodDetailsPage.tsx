import { useCurrentTime } from "../../features/listings/hooks/useCurrentTime";
import { useParams } from "react-router-dom";
import { ROUTES } from "../../app/route-paths";
import { useAuth } from "../../features/auth/hooks/useAuth";
import { usePublicListing } from "../../features/listings/hooks/useListings";
import { ListingPageHeader } from "../../features/listings/components/ListingPageHeader";
import { ListingActionLink } from "../../features/listings/components/ListingActionLink";
import {
  dietaryLabels,
  formatDateTime,
  formatQuantity,
} from "../../features/listings/utils/listing-format";
import { Card } from "../../components/ui/Card";
import { LoadingState } from "../../components/feedback/LoadingState";
import { ErrorState } from "../../components/feedback/ErrorState";
import { normalizeApiError } from "../../services/api-error";

export function FoodDetailsPage() {
  const now = useCurrentTime();
  const { id = "" } = useParams();
  const { state } = useAuth();

  const query = usePublicListing(state.user?.id ?? "", id);

  if (!id) {
    return <ErrorState message="Food listing not found." />;
  }

  if (query.isPending) {
    return <LoadingState message="Loading food details..." />;
  }

  if (query.isError) {
    const error = normalizeApiError(query.error);

    return (
      <div className="space-y-4">
        <ListingActionLink to={ROUTES.RECEIVER.BROWSE}>
          Back to browse
        </ListingActionLink>

        <ErrorState
          title={
            error.kind === "not-found"
              ? "Food is no longer available"
              : "Unable to load food details"
          }
          message={
            error.kind === "not-found"
              ? "This listing is unavailable or no longer eligible for discovery."
              : error.message
          }
          onRetry={() => void query.refetch()}
        />
      </div>
    );
  }

  const listing = query.data;

  const available =
    listing.status === "ACTIVE" &&
    listing.availableQuantity > 0 &&
    new Date(listing.pickupDeadline).getTime() > now;

  const donorName =
    listing.donor.profile?.organizationName ||
    listing.donor.profile?.displayName ||
    "Food donor";

  const foodFields = [
    ["Category", listing.category.name],
    ["Dietary type", dietaryLabels[listing.dietaryType]],
    ["Description", listing.description],
    ["Allergen information", listing.allergenInformation],
    ["Storage information", listing.storageInformation],
    ["Handling instructions", listing.handlingInstructions],
    ["Prepared at", formatDateTime(listing.preparedAt)],
    ["Packaged at", formatDateTime(listing.packagedAt)],
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <ListingActionLink to={ROUTES.RECEIVER.BROWSE}>
        Back to browse
      </ListingActionLink>

      <ListingPageHeader
        title={listing.title}
        description={`Published by ${donorName}`}
      />

      <Card className="space-y-3">
        <p className="text-small text-content-secondary">
          Available portions
        </p>
        <p className="numeric text-number-lg font-bold text-brand">
          {formatQuantity(listing.availableQuantity)}
        </p>
        <p className="text-small font-semibold">
          {available ? "Currently available" : "Currently unavailable"}
        </p>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-heading-2">Food information</h2>

        <dl className="grid gap-5 sm:grid-cols-2">
          {foodFields.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-caption font-semibold text-content-secondary">
                {label}
              </dt>
              <dd className="mt-1 whitespace-pre-wrap break-words">
                {value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="rounded-control border border-border bg-surface p-4">
          <p className="font-semibold">Food safety notice</p>
          <p className="mt-2 text-small text-content-secondary">
            Dietary and allergen information is supplied by the donor
            and has not been independently verified. Confirm suitability
            before consuming food.
          </p>
        </div>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-heading-2">Pickup information</h2>

        <div>
          <p className="text-caption text-content-secondary">Public area</p>
          <p className="break-words">{listing.publicLocation}</p>
        </div>

        <div>
          <p className="text-caption text-content-secondary">Pickup deadline</p>
          <p>{formatDateTime(listing.pickupDeadline)}</p>
        </div>

        <p className="text-small text-content-secondary">
          Private pickup information is not displayed during food discovery.
        </p>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-heading-2">Reserve food</h2>
        <p className="text-small text-content-secondary">
          {available
            ? "Food reservations will be enabled when the reservation module is completed."
            : "This food cannot currently be reserved."}
        </p>
      </Card>
    </div>
  );
}
