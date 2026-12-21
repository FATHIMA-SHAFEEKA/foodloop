import { ListingGallery } from "../../features/images/ListingGallery";
import { usePendingClaim } from "../../features/claims/utils/pending-claim";
import { ClaimRecoveryPanel } from "../../features/claims/components/ClaimRecoveryPanel";
import { useState } from "react";
import { ReservationForm } from "../../features/claims/components/ReservationForm";
import type { CreatedClaim } from "../../features/claims/types/claim.types";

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
  const [confirmation, setConfirmation] = useState<CreatedClaim | null>(null);
  const now = useCurrentTime();
  const { id = "" } = useParams();
  const { state } = useAuth();

  const query = usePublicListing(state.user?.id ?? "", id);
  const recovery = usePendingClaim(state.user?.id ?? "", "reserve", id);

  if (confirmation && confirmation.listingId === id) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <ListingPageHeader
          title="Reservation confirmed"
          description="Your food reservation has been successfully created."
        />

        <Card className="space-y-4">
          <p role="status" className="font-semibold text-brand">
            Reservation successful
          </p>

          <p className="numeric text-number-lg font-bold">
            {formatQuantity(confirmation.quantity)}
          </p>

          <p>Portions reserved</p>

          <p className="text-small text-content-secondary">
            Your reservation is now active. Keep track of the
            pickup deadline and collection requirements.
          </p>

          <div className="flex flex-wrap gap-3">
            <ListingActionLink
              to={`${ROUTES.RECEIVER.CLAIMS}/${encodeURIComponent(confirmation.id)}`}
            >
              View reservation
            </ListingActionLink>

            <ListingActionLink to={ROUTES.RECEIVER.CLAIMS}>
              My reservations
            </ListingActionLink>

            <ListingActionLink to={ROUTES.RECEIVER.BROWSE}>
              Continue browsing
            </ListingActionLink>
          </div>
        </Card>
      </div>
    );
  }

  if (recovery.request || recovery.invalid) {
    return <ClaimRecoveryPanel key={`${state.user?.id ?? ""}:${id}`} userId={state.user?.id ?? ""} id={id} operation="reserve" onReserved={setConfirmation} />;
  }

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

      <ListingGallery listingId={listing.id} />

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

      <ReservationForm
        key={`${state.user?.id ?? ""}:${listing.id}`}
        userId={state.user?.id ?? ""}
        listing={listing}
        available={available}
        onReserved={setConfirmation}
      />
    </div>
  );
}
