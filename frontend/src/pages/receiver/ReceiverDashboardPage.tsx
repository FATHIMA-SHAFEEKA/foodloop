import { PersonalImpactPanel } from "../../features/impact/components/PersonalImpactPanel";
import { ClaimStatusBadge } from "../../features/claims/components/ClaimStatusBadge";
import { ROUTES } from "../../app/route-paths";
import { useAuth } from "../../features/auth/hooks/useAuth";
import { useReceiverDashboard } from "../../features/listings/hooks/useListings";
import { ListingPageHeader } from "../../features/listings/components/ListingPageHeader";
import { ListingActionLink } from "../../features/listings/components/ListingActionLink";
import { FoodDiscoveryCard } from "../../features/listings/components/FoodDiscoveryCard";
import {
  formatDateTime,
  formatQuantity,
} from "../../features/listings/utils/listing-format";
import { Card } from "../../components/ui/Card";
import { LoadingState } from "../../components/feedback/LoadingState";
import { ErrorState } from "../../components/feedback/ErrorState";
import { EmptyState } from "../../components/feedback/EmptyState";
import { normalizeApiError } from "../../services/api-error";

export function ReceiverDashboardPage() {
  const { state } = useAuth();
  const query = useReceiverDashboard(state.user?.id ?? "");

  if (query.isPending) {
    return <LoadingState message="Loading dashboard..." />;
  }

  if (query.isError) {
    return (
      <ErrorState
        message={normalizeApiError(query.error).message}
        onRetry={() => void query.refetch()}
      />
    );
  }

  const {
    summary,
    recommendedListings,
    upcomingClaims,
  } = query.data;

  const stats = [
    ["Available listings", summary.availableListings],
    ["Active reservations", summary.activeReservations],
    ["Collected portions", summary.collectedPortions],
    ["Completed collections", summary.completedCollections],
  ] as const;

  return (
    <div className="space-y-6">
      <ListingPageHeader
        title="Receiver dashboard"
        description="Discover surplus food and track your collections."
        action={
          <div className="flex flex-wrap gap-2">
            <ListingActionLink to={ROUTES.RECEIVER.BROWSE} primary>
              Browse food
            </ListingActionLink>

            <ListingActionLink to={ROUTES.RECEIVER.CLAIMS}>
              My reservations
            </ListingActionLink>
          </div>
        }
      />

      <section
        aria-label="Receiver statistics"
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        {stats.map(([label, value]) => (
          <Card key={label}>
            <p className="text-small text-content-secondary">{label}</p>
            <p className="numeric mt-2 text-number-lg font-bold text-brand">
              {formatQuantity(value)}
            </p>
          </Card>
        ))}
      </section>

      <section className="space-y-4">
        <h2 className="text-heading-2">Recommended food</h2>

        {recommendedListings.length === 0 ? (
          <Card>
            <EmptyState
              title="No available food yet"
              description="Check back when new food is published."
            />
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {recommendedListings.map((listing) => (
              <FoodDiscoveryCard key={listing.id} listing={listing} />
            ))}
          </div>
        )}
      </section>

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-heading-2">
            Upcoming pickups
          </h2>

          <ListingActionLink to={ROUTES.RECEIVER.CLAIMS}>
            View all
          </ListingActionLink>
        </div>

        {upcomingClaims.length === 0 ? (
          <EmptyState
            title="No upcoming pickups"
            description="Your active food reservations will appear here."
          />
        ) : (
          <div className="divide-y divide-border">
            {upcomingClaims.map((claim) => (
              <div key={claim.id} className="space-y-1 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">
                    {claim.listing.title}
                  </p>

                  <ClaimStatusBadge status={claim.status} />
                </div>
                <p className="text-small text-content-secondary">
                  {formatQuantity(claim.quantity)} reserved portions
                </p>
                <p className="text-small">
                  {claim.listing.publicLocation}
                </p>
                <p className="text-caption text-content-secondary">
                  Deadline: {formatDateTime(claim.listing.pickupDeadline)}
                </p>

                <div className="pt-3">
                  <ListingActionLink
                    to={`${ROUTES.RECEIVER.CLAIMS}/${encodeURIComponent(claim.id)}`}
                  >
                    View reservation
                  </ListingActionLink>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
      <PersonalImpactPanel />
    </div>
  );
}
