import { useState } from "react";
import { Link } from "react-router-dom";

import { useAuth } from "../../features/auth/hooks/useAuth";

import {
  useOwnClaims,
} from "../../features/claims/hooks/useClaims";

import {
  ClaimStatusBadge,
} from "../../features/claims/components/ClaimStatusBadge";

import type {
  ClaimStatus,
  ClaimHistoryQuery,
} from "../../features/claims/types/claim.types";

import {
  formatDateTime,
  formatQuantity,
} from "../../features/listings/utils/listing-format";

import {
  normalizeApiError,
} from "../../services/api-error";

import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";

import {
  LoadingState,
} from "../../components/feedback/LoadingState";

import {
  ErrorState,
} from "../../components/feedback/ErrorState";

import {
  EmptyState,
} from "../../components/feedback/EmptyState";

const PAGE_SIZE = 12;

type Filter = "ALL" | ClaimStatus;

const filters: Array<{
  value: Filter;
  label: string;
}> = [
  { value: "ALL", label: "All reservations" },
  { value: "RESERVED", label: "Reserved" },
  { value: "COLLECTED", label: "Collected" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "EXPIRED", label: "Expired" },
];

export function MyReservationsPage() {
  const { state } = useAuth();

  const userId = state.user?.id ?? "";

  const [filter, setFilter] = useState<Filter>("ALL");
  const [page, setPage] = useState(1);

  const params: ClaimHistoryQuery = {
    page,
    limit: PAGE_SIZE,
    ...(filter === "ALL" ? {} : { status: filter }),
  };

  const query = useOwnClaims(userId, params);

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-heading-1">
          My Reservations
        </h1>

        <p className="text-content-secondary">
          Manage your reservations and keep track of
          upcoming food collections.
        </p>
      </header>

      <div
        role="group"
        aria-label="Filter reservations by status"
        className="flex flex-wrap gap-2"
      >
        {filters.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={filter === item.value}
            onClick={() => {
              setFilter(item.value);
              setPage(1);
            }}
            className={`rounded-pill border px-4 py-2 text-small font-semibold transition-colors ${
              filter === item.value
                ? "border-brand bg-brand text-white"
                : "border-border bg-background text-content hover:bg-surface"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {query.isPending ? (
        <LoadingState message="Loading your reservations..." />
      ) : query.isError ? (
        <ErrorState
          message={normalizeApiError(query.error).message}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p
              role="status"
              className="text-small text-content-secondary"
            >
              {formatQuantity(query.data.meta.total)} reservations
            </p>

            {query.isFetching && (
              <span className="text-caption text-content-secondary">
                Updating...
              </span>
            )}
          </div>

          {query.data.data.length === 0 ? (
            <EmptyState
              title="No reservations found"
              description={
                filter === "ALL"
                  ? "Your food reservations will appear here."
                  : "No reservations match the selected status."
              }
              action={
                filter !== "ALL" ? (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setFilter("ALL");
                      setPage(1);
                    }}
                  >
                    Show all reservations
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {query.data.data.map((claim) => {
                const donor = claim.listing.donor.profile;

                return (
                  <Card
                    key={claim.id}
                    className="flex min-w-0 flex-col gap-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <h2 className="break-words text-heading-3">
                          {claim.listing.title}
                        </h2>

                        <p className="mt-1 break-words text-small text-content-secondary">
                          {donor?.organizationName ||
                            donor?.displayName ||
                            "Food donor"}
                        </p>
                      </div>

                      <ClaimStatusBadge status={claim.status} />
                    </div>

                    <dl className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <dt className="text-caption text-content-secondary">
                          Reserved portions
                        </dt>

                        <dd className="numeric font-semibold">
                          {formatQuantity(claim.quantity)}
                        </dd>
                      </div>

                      <div>
                        <dt className="text-caption text-content-secondary">
                          Area
                        </dt>

                        <dd className="break-words text-small">
                          {claim.listing.publicLocation}
                        </dd>
                      </div>

                      <div>
                        <dt className="text-caption text-content-secondary">
                          Reserved on
                        </dt>

                        <dd className="text-small">
                          {formatDateTime(claim.reservedAt)}
                        </dd>
                      </div>

                      <div>
                        <dt className="text-caption text-content-secondary">
                          Pickup deadline
                        </dt>

                        <dd className="text-small">
                          {formatDateTime(
                            claim.listing.pickupDeadline,
                          )}
                        </dd>
                      </div>
                    </dl>

                    <Link
                      to={encodeURIComponent(claim.id)}
                      className="mt-auto block rounded-control border border-border px-4 py-3 text-center text-small font-semibold text-brand hover:bg-brand-light"
                    >
                      View reservation
                    </Link>
                  </Card>
                );
              })}
            </div>
          )}

          {query.data.meta.totalPages > 1 || page > 1 ? (
            <nav
              aria-label="Reservation pagination"
              className="flex flex-wrap items-center justify-between gap-3"
            >
              <Button
                variant="outline"
                disabled={page <= 1 || query.isFetching}
                onClick={() =>
                  setPage((current) => Math.max(1, current - 1))
                }
              >
                Previous
              </Button>

              <span className="text-small text-content-secondary">
                Page {page} of{" "}
                {Math.max(1, query.data.meta.totalPages)}
              </span>

              <Button
                variant="outline"
                disabled={
                  page >= query.data.meta.totalPages ||
                  query.isFetching
                }
                onClick={() =>
                  setPage((current) => current + 1)
                }
              >
                Next
              </Button>
            </nav>
          ) : null}
        </>
      )}
    </div>
  );
}
