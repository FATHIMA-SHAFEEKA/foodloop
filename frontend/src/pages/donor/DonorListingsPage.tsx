import { useState } from "react";
import { ROUTES } from "../../app/route-paths";
import { useAuth } from "../../features/auth/hooks/useAuth";
import { useOwnedListings } from "../../features/listings/hooks/useListings";
import type { ListingStatus } from "../../features/listings/types/listing.types";
import { ListingPageHeader } from "../../features/listings/components/ListingPageHeader";
import { ListingActionLink } from "../../features/listings/components/ListingActionLink";
import { ListingStatusBadge } from "../../features/listings/components/ListingStatusBadge";
import { ListingInventory } from "../../features/listings/components/ListingInventory";
import { ListingPagination } from "../../features/listings/components/ListingPagination";
import { formatDateTime, canModifyListing } from "../../features/listings/utils/listing-format";
import { Card } from "../../components/ui/Card";
import { LoadingState } from "../../components/feedback/LoadingState";
import { ErrorState } from "../../components/feedback/ErrorState";
import { EmptyState } from "../../components/feedback/EmptyState";
import { normalizeApiError } from "../../services/api-error";

export function DonorListingsPage() {
  const { state } = useAuth();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<ListingStatus | "">("");
  const query = useOwnedListings(state.user?.id ?? "", {
    page, limit: 10, ...(status ? { status } : {}),
  });

  return (
    <div className="space-y-6">
      <ListingPageHeader title="My listings"
        description="Manage your published food and track inventory."
        action={<ListingActionLink to={ROUTES.DONOR.CREATE_LISTING} primary>
          + Publish food
        </ListingActionLink>} />

      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="listing-status" className="text-small font-semibold">
          Listing status
        </label>
        <select id="listing-status" value={status}
          onChange={(event) => {
            setStatus(event.target.value as ListingStatus | "");
            setPage(1);
          }}
          className="min-h-11 rounded-control border border-border-strong bg-background px-3">
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="COMPLETED">Completed</option>
          <option value="EXPIRED">Expired</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>

      {query.isPending ? <LoadingState /> : query.isError ? (
        <ErrorState message={normalizeApiError(query.error).message}
          onRetry={() => void query.refetch()} />
      ) : (
        <>
          {query.data.data.length === 0 ? (
            <EmptyState title="No listings found"
              description="Publish food or change the status filter." />
          ) : (
            <div className="grid gap-4">
              {query.data.data.map((listing) => (
                <Card key={listing.id} className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-heading-2">{listing.title}</h2>
                      <p className="text-small text-content-secondary">
                        {listing.category.name} - {listing.publicLocation}
                      </p>
                    </div>
                    <ListingStatusBadge status={listing.status} />
                  </div>
                  <p className="text-small text-content-secondary">
                    Pickup deadline: {formatDateTime(listing.pickupDeadline)}
                  </p>
                  <ListingInventory listing={listing} />
                  <div className="flex flex-wrap gap-3">
                    <ListingActionLink to={`${ROUTES.DONOR.LISTINGS}/${listing.id}`}>
                      View details
                    </ListingActionLink>
                    {canModifyListing(listing) && (
                      <ListingActionLink to={`${ROUTES.DONOR.LISTINGS}/${listing.id}/edit`}>
                        Edit listing
                      </ListingActionLink>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
          <ListingPagination page={page}
            totalPages={query.data.meta.totalPages} onChange={setPage} />
        </>
      )}
    </div>
  );
}
