import { ClaimStatusBadge } from "../../claims/components/ClaimStatusBadge";
import { DonorClaimDetails } from "../../claims/components/DonorClaimDetails";

import { useState } from "react";
import { useAssociatedClaims } from "../hooks/useListings";
import { formatDateTime } from "../utils/listing-format";
import { LoadingState } from "../../../components/feedback/LoadingState";
import { ErrorState } from "../../../components/feedback/ErrorState";
import { EmptyState } from "../../../components/feedback/EmptyState";
import { normalizeApiError } from "../../../services/api-error";
import { Card } from "../../../components/ui/Card";
import { ListingPagination } from "./ListingPagination";

export function AssociatedClaims({
  userId, listingId,
}: {
  userId: string;
  listingId: string;
}) {
  const [page, setPage] = useState(1);
  const query = useAssociatedClaims(userId, listingId, { page, limit: 10 });

  return (
    <Card className="space-y-4">
      <h2 className="text-heading-2">Associated claims</h2>
      {query.isPending ? (
        <LoadingState message="Loading claims..." />
      ) : query.isError ? (
        <ErrorState
          message={normalizeApiError(query.error).message}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <>
          {query.data.data.length === 0 ? (
            <EmptyState title="No claims"
              description="There are no claims on this page." />
          ) : (
            <div className="divide-y divide-border">
              {query.data.data.map((claim) => (
                <div key={claim.id} className="flex flex-wrap justify-between gap-3 py-4">
                  <div>
                    <p className="font-semibold">
                      {claim.receiver.profile?.organizationName ||
                        claim.receiver.profile?.displayName || "Receiver"}
                    </p>
                    <p className="text-small text-content-secondary">
                      {claim.quantity} portions
                    </p>
                    <p className="text-caption text-content-secondary">
                      Reserved: {formatDateTime(claim.reservedAt)}
                    </p>
                    {claim.collectedAt && (
                      <p className="text-caption">
                        Collected: {formatDateTime(claim.collectedAt)}
                      </p>
                    )}
                    {claim.cancelledAt && (
                      <p className="text-caption">
                        Cancelled: {formatDateTime(claim.cancelledAt)}
                      </p>
                    )}
                    {claim.expiredAt && (
                      <p className="text-caption">
                        Expired: {formatDateTime(claim.expiredAt)}
                      </p>
                    )}
                  </div>
                  <ClaimStatusBadge status={claim.status} />

                  <DonorClaimDetails
                    key={`${userId}:${claim.id}`}
                    userId={userId}
                    claimId={claim.id}
                  />
                </div>
              ))}
            </div>
          )}
          <ListingPagination page={page}
            totalPages={query.data.meta.totalPages} onChange={setPage} />
        </>
      )}
    </Card>
  );
}
