import { usePendingClaim } from "../../features/claims/utils/pending-claim";
import { ClaimRecoveryPanel } from "../../features/claims/components/ClaimRecoveryPanel";
import { PickupInformationCard } from "../../features/claims/components/PickupInformationCard";
import { CancelReservationCard } from "../../features/claims/components/CancelReservationCard";

import { Link, useParams } from "react-router-dom";

import { useAuth } from "../../features/auth/hooks/useAuth";

import {
  useClaimDetails,
} from "../../features/claims/hooks/useClaims";

import {
  ClaimStatusBadge,
} from "../../features/claims/components/ClaimStatusBadge";

import {
  formatDateTime,
  formatQuantity,
} from "../../features/listings/utils/listing-format";

import {
  normalizeApiError,
} from "../../services/api-error";

import { Card } from "../../components/ui/Card";

import {
  LoadingState,
} from "../../components/feedback/LoadingState";

import {
  ErrorState,
} from "../../components/feedback/ErrorState";

export function ReservationDetailsPage() {
  const { id = "" } = useParams<{ id: string }>();

  const { state } = useAuth();

  const userId = state.user?.id ?? "";

  const query = useClaimDetails(userId, id);
  const recovery = usePendingClaim(userId, "cancel", id);

  if (recovery.request || recovery.invalid) {
    return <ClaimRecoveryPanel key={`${userId}:${id}`} userId={userId} id={id} operation="cancel" />;
  }

  if (!id) {
    return (
      <ErrorState message="Reservation not found." />
    );
  }

  if (query.isPending) {
    return (
      <LoadingState message="Loading reservation details..." />
    );
  }

  if (query.isError) {
    return (
      <ErrorState
        message={normalizeApiError(query.error).message}
        onRetry={() => void query.refetch()}
      />
    );
  }

  const claim = query.data;
  const donor = claim.listing.donor.profile;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link
        to=".."
        relative="path"
        className="inline-flex text-small font-semibold text-brand"
      >
        Back to reservations
      </Link>

      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-heading-1">
            Reservation details
          </h1>

          <ClaimStatusBadge status={claim.status} />
        </div>

        <p className="text-small text-content-secondary">
          Reference: <span className="break-all">{claim.id}</span>
        </p>
      </header>

      <Card className="space-y-5">
        <div>
          <h2 className="break-words text-heading-2">
            {claim.listing.title}
          </h2>

          <p className="mt-2 text-content-secondary">
            {donor?.organizationName ||
              donor?.displayName ||
              "Food donor"}
          </p>
        </div>

        <dl className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-control bg-surface p-4">
            <dt className="text-small text-content-secondary">
              Reserved portions
            </dt>

            <dd className="numeric mt-1 text-number-lg font-bold">
              {formatQuantity(claim.quantity)}
            </dd>
          </div>

          <div className="rounded-control bg-surface p-4">
            <dt className="text-small text-content-secondary">
              Pickup deadline
            </dt>

            <dd className="mt-2 font-semibold">
              {formatDateTime(claim.listing.pickupDeadline)}
            </dd>
          </div>

          <div>
            <dt className="text-caption text-content-secondary">
              Pickup area
            </dt>

            <dd className="mt-1 break-words">
              {claim.listing.publicLocation}
            </dd>
          </div>

          <div>
            <dt className="text-caption text-content-secondary">
              Reservation created
            </dt>

            <dd className="mt-1">
              {formatDateTime(claim.reservedAt)}
            </dd>
          </div>
        </dl>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-heading-2">
          Reservation activity
        </h2>

        <ol className="space-y-4">
          <li className="border-l-2 border-brand pl-4">
            <p className="font-semibold">
              Reservation created
            </p>

            <p className="text-small text-content-secondary">
              {formatDateTime(claim.reservedAt)}
            </p>
          </li>

          {claim.collectedAt && (
            <li className="border-l-2 border-green-600 pl-4">
              <p className="font-semibold">
                Food collected
              </p>

              <p className="text-small text-content-secondary">
                {formatDateTime(claim.collectedAt)}
              </p>
            </li>
          )}

          {claim.cancelledAt && (
            <li className="border-l-2 border-border-strong pl-4">
              <p className="font-semibold">
                Reservation cancelled
              </p>

              <p className="text-small text-content-secondary">
                {formatDateTime(claim.cancelledAt)}
              </p>
            </li>
          )}

          {claim.expiredAt && (
            <li className="border-l-2 border-amber-600 pl-4">
              <p className="font-semibold">
                Reservation expired
              </p>

              <p className="text-small text-content-secondary">
                {formatDateTime(claim.expiredAt)}
              </p>
            </li>
          )}
        </ol>
      </Card>

      {claim.collection && (
        <Card className="space-y-3">
          <h2 className="text-heading-2">
            Collection receipt
          </h2>

          <p>
            {formatQuantity(claim.collection.quantity)} portions
            successfully collected.
          </p>

          <p className="text-small text-content-secondary">
            Collected on{" "}
            {formatDateTime(claim.collection.collectedAt)}
          </p>

          <p className="break-all text-caption text-content-secondary">
            Receipt: {claim.collection.id}
          </p>
        </Card>
      )}

      {claim.status === "RESERVED" && (
        <PickupInformationCard
          key={`${userId}:${claim.id}:pickup`}
          userId={userId}
          claimId={claim.id}
          permitted={claim.permissions.canViewPickup}
          pickupDeadline={claim.listing.pickupDeadline}
        />
      )}

      <CancelReservationCard
        key={`${userId}:${claim.id}:cancel`}
        userId={userId}
        claimId={claim.id}
        status={claim.status}
        permitted={claim.permissions.canCancel}
        pickupDeadline={claim.listing.pickupDeadline}
      />
    </div>
  );
}
