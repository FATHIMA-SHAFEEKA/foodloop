import { ArrowRight, CalendarBlank, Clock, MapPin, Package, MagnifyingGlass } from "@phosphor-icons/react";
import { ROUTES } from "../../app/route-paths";
import "../../styles/receiver-discovery.css";
import "../../styles/receiver-workflows.css";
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
    <div className="receiver-workspace reservation-workspace">
      <header className="receiver-hero">
        <div>
          <h1>My Reservations</h1>
          <p>Manage your reservations, prepare for pickup and review completed collections.</p>
        </div>
        <Link to={ROUTES.RECEIVER.BROWSE} className="receiver-hero-action">
          <MagnifyingGlass size={19} aria-hidden="true" />
          Browse food
        </Link>
      </header>

      <div
        role="group"
        aria-label="Filter reservations by status"
        className="reservation-filters"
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
            className="reservation-filter"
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
              className="receiver-result-count"
            >
              {formatQuantity(query.data.meta.total)} {query.data.meta.total === 1 ? "reservation" : "reservations"}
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
                ) : (
                  <Link to={ROUTES.RECEIVER.BROWSE} className="receiver-food-action">Find available food</Link>
                )
              }
            />
          ) : (
            <div className="reservation-list-grid">
              {query.data.data.map((claim) => {
                const donor = claim.listing.donor.profile;

                return (
                  <article
                    key={claim.id}
                    aria-label={claim.listing.title}
                    className="reservation-list-card"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <h2 className="receiver-food-title">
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

                    <dl className="reservation-summary-grid">
                      <div className="reservation-quantity">
                        <Package size={21} aria-hidden="true" />
                        <dt className="text-caption text-content-secondary">
                          Reserved portions
                        </dt>

                        <dd className="numeric reservation-number">
                          {formatQuantity(claim.quantity)}
                        </dd>
                      </div>

                      <div>
                        <MapPin size={20} aria-hidden="true" />
                        <dt className="text-caption text-content-secondary">
                          Area
                        </dt>

                        <dd className="break-words text-small">
                          {claim.listing.publicLocation}
                        </dd>
                      </div>

                      <div>
                        <CalendarBlank size={20} aria-hidden="true" />
                        <dt className="text-caption text-content-secondary">
                          Reserved on
                        </dt>

                        <dd className="text-small">
                          {formatDateTime(claim.reservedAt)}
                        </dd>
                      </div>

                      <div>
                        <Clock size={20} aria-hidden="true" />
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
                      className={claim.status === "RESERVED" ? "receiver-food-action" : "receiver-pickup-link mt-auto"}
                    >
                      View reservation <ArrowRight size={17} aria-hidden="true" />
                    </Link>
                  </article>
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
