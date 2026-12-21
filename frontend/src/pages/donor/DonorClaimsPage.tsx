import { useState } from "react";

import { ROUTES } from "../../app/route-paths";
import { useAuth } from "../../features/auth/hooks/useAuth";

import { useOwnedListings } from "../../features/listings/hooks/useListings";
import { AssociatedClaims } from "../../features/listings/components/AssociatedClaims";
import { ListingPageHeader } from "../../features/listings/components/ListingPageHeader";
import { ListingActionLink } from "../../features/listings/components/ListingActionLink";
import { ListingPagination } from "../../features/listings/components/ListingPagination";
import { ListingStatusBadge } from "../../features/listings/components/ListingStatusBadge";

import {
  formatDateTime,
  formatQuantity,
} from "../../features/listings/utils/listing-format";

import type { ListingStatus } from "../../features/listings/types/listing.types";

import { Card } from "../../components/ui/Card";
import { LoadingState } from "../../components/feedback/LoadingState";
import { ErrorState } from "../../components/feedback/ErrorState";
import { EmptyState } from "../../components/feedback/EmptyState";
import { normalizeApiError } from "../../services/api-error";

export function DonorClaimsPage() {
  const { state } = useAuth();
  const userId = state.user?.id ?? "";

  const [page, setPage] = useState(1);
  const [status, setStatus] =
    useState<ListingStatus | "">("");

  const [selectedId, setSelectedId] = useState("");

  const query = useOwnedListings(userId, {
    page,
    limit: 10,
    ...(status ? { status } : {}),
  });

  const listings = query.data?.data ?? [];

  const selected = listings.find(
    (listing) => listing.id === selectedId,
  );

  return (
    <div className="space-y-6">
      <ListingPageHeader
        title="Incoming claims"
        description="Manage reservations, verify pickups and confirm food collections."
        action={
          <ListingActionLink to={ROUTES.DONOR.LISTINGS}>
            My listings
          </ListingActionLink>
        }
      />

      <Card className="space-y-4">
        <div className="space-y-2">
          <label
            htmlFor="claim-listing-status"
            className="block text-small font-semibold"
          >
            Filter food listings
          </label>

          <select
            id="claim-listing-status"
            value={status}
            onChange={(event) => {
              setStatus(
                event.target.value as ListingStatus | "",
              );

              setSelectedId("");
              setPage(1);
            }}
            className="min-h-11 w-full rounded-control border border-border-strong bg-background px-3 sm:max-w-xs"
          >
            <option value="">All listing statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="COMPLETED">Completed</option>
            <option value="EXPIRED">Expired</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>

        {query.isPending ? (
          <LoadingState message="Loading your food listings..." />
        ) : query.isError ? (
          <ErrorState
            message={normalizeApiError(query.error).message}
            onRetry={() => void query.refetch()}
          />
        ) : listings.length === 0 ? (
          <EmptyState
            title="No food listings found"
            description="Publish food or select another listing status."
            action={
              <ListingActionLink
                to={ROUTES.DONOR.CREATE_LISTING}
                primary
              >
                Publish food
              </ListingActionLink>
            }
          />
        ) : (
          <>
            <div className="space-y-2">
              <label
                htmlFor="claim-listing"
                className="block text-small font-semibold"
              >
                Select a food listing
              </label>

              <select
                id="claim-listing"
                value={selected?.id ?? ""}
                onChange={(event) =>
                  setSelectedId(event.target.value)
                }
                className="min-h-11 w-full rounded-control border border-border-strong bg-background px-3"
              >
                <option value="">Choose a listing</option>

                {listings.map((listing) => (
                  <option
                    key={listing.id}
                    value={listing.id}
                  >
                    {listing.title} - {listing.publicLocation}
                  </option>
                ))}
              </select>
            </div>

            <ListingPagination
              page={page}
              totalPages={query.data.meta.totalPages}
              onChange={(nextPage) => {
                setSelectedId("");
                setPage(nextPage);
              }}
            />
          </>
        )}
      </Card>

      {!query.isPending &&
        !query.isError &&
        selected && (
          <>
            <Card className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="break-words text-heading-2">
                    {selected.title}
                  </h2>

                  <p className="text-small text-content-secondary">
                    {selected.publicLocation}
                  </p>
                </div>

                <ListingStatusBadge
                  status={selected.status}
                />
              </div>

              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  ["Total", selected.totalQuantity],
                  ["Available", selected.availableQuantity],
                  ["Reserved", selected.reservedQuantity],
                  ["Collected", selected.collectedQuantity],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="rounded-control bg-surface p-3"
                  >
                    <dt className="text-caption text-content-secondary">
                      {label}
                    </dt>

                    <dd className="numeric mt-1 text-xl font-bold">
                      {formatQuantity(Number(value))}
                    </dd>
                  </div>
                ))}
              </dl>

              <p className="text-small text-content-secondary">
                Pickup deadline:{" "}
                {formatDateTime(selected.pickupDeadline)}
              </p>

              <ListingActionLink
                to={`${ROUTES.DONOR.LISTINGS}/${selected.id}`}
              >
                View food listing
              </ListingActionLink>
            </Card>

            <AssociatedClaims
              key={`${userId}:${selected.id}`}
              userId={userId}
              listingId={selected.id}
            />
          </>
        )}

      {!query.isPending &&
        !query.isError &&
        listings.length > 0 &&
        !selected && (
          <EmptyState
            title="Select a food listing"
            description="Choose a listing to view its reservations and manage collections."
          />
        )}
    </div>
  );
}
