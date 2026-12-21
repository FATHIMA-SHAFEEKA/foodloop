import { usePendingClaim } from "../utils/pending-claim";
import { ClaimRecoveryPanel } from "./ClaimRecoveryPanel";
import { PickupVerificationForm } from "./PickupVerificationForm";
import { useState } from "react";

import { Button } from "../../../components/ui/Button";
import { LoadingState } from "../../../components/feedback/LoadingState";
import { ErrorState } from "../../../components/feedback/ErrorState";
import { normalizeApiError } from "../../../services/api-error";

import { useClaimDetails } from "../hooks/useClaims";
import { ClaimStatusBadge } from "./ClaimStatusBadge";

import {
  formatDateTime,
  formatQuantity,
} from "../../listings/utils/listing-format";

export function ClaimInformation({
  userId,
  claimId,
}: {
  userId: string;
  claimId: string;
}) {
  const query = useClaimDetails(userId, claimId);
  const recovery = usePendingClaim(userId, "collect", claimId);

  if (recovery.request || recovery.invalid) {
    return <ClaimRecoveryPanel key={`${userId}:${claimId}`} userId={userId} id={claimId} operation="collect" />;
  }

  if (query.isPending) {
    return <LoadingState message="Loading reservation..." />;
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

  if (claim.id !== claimId) {
    return <ErrorState message="Reservation information is unavailable." />;
  }

  const receiver =
    claim.receiver.profile?.organizationName ||
    claim.receiver.profile?.displayName ||
    "Receiver";

  const fields = [
    ["Food listing", claim.listing.title],
    ["Receiver", receiver],
    ["Reserved portions", formatQuantity(claim.quantity)],
    ["Reserved at", formatDateTime(claim.reservedAt)],
    ["Pickup deadline", formatDateTime(claim.listing.pickupDeadline)],
  ];

  return (
    <div className="space-y-4 rounded-control border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">
          Reservation details
        </h3>

        <ClaimStatusBadge status={claim.status} />
      </div>

      <dl className="grid gap-4 sm:grid-cols-2">
        {fields.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-caption text-content-secondary">
              {label}
            </dt>

            <dd className="mt-1 break-words font-medium">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      {claim.status === "RESERVED" && (
        <PickupVerificationForm
          key={`${userId}:${claim.id}:verification`}
          userId={userId}
          claim={claim}
        />
      )}

      {claim.collection && (
        <section className="space-y-2 border-t border-border pt-4">
          <h3 className="font-semibold text-green-800">
            Collection completed
          </h3>

          <p className="text-small">
            {formatQuantity(claim.collection.quantity)} portions collected.
          </p>

          <p className="text-caption text-content-secondary">
            {formatDateTime(claim.collection.collectedAt)}
          </p>
        </section>
      )}

      {claim.cancelledAt && (
        <p className="text-small text-content-secondary">
          Cancelled: {formatDateTime(claim.cancelledAt)}
        </p>
      )}

      {claim.expiredAt && (
        <p className="text-small text-content-secondary">
          Expired: {formatDateTime(claim.expiredAt)}
        </p>
      )}
    </div>
  );
}

export function DonorClaimDetails({
  userId,
  claimId,
}: {
  userId: string;
  claimId: string;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="w-full space-y-3">
      <Button
        variant="outline"
        aria-expanded={expanded}
        onClick={() => setExpanded((current) => !current)}
      >
        {expanded
          ? "Hide reservation details"
          : "View reservation details"}
      </Button>

      {expanded && (
        <ClaimInformation
          key={`${userId}:${claimId}`}
          userId={userId}
          claimId={claimId}
        />
      )}
    </div>
  );
}
