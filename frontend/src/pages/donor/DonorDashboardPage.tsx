import { PersonalImpactPanel } from "../../features/impact/components/PersonalImpactPanel";
import { Link } from "react-router-dom";
import { ROUTES } from "../../app/route-paths";
import { useAuth } from "../../features/auth/hooks/useAuth";
import { useDonorDashboard } from "../../features/listings/hooks/useListings";
import { ListingPageHeader } from "../../features/listings/components/ListingPageHeader";
import { ListingActionLink } from "../../features/listings/components/ListingActionLink";
import { ListingStatusBadge } from "../../features/listings/components/ListingStatusBadge";
import { formatDateTime, formatQuantity } from "../../features/listings/utils/listing-format";
import { Card } from "../../components/ui/Card";
import { LoadingState } from "../../components/feedback/LoadingState";
import { ErrorState } from "../../components/feedback/ErrorState";
import { EmptyState } from "../../components/feedback/EmptyState";
import { normalizeApiError } from "../../services/api-error";

export function DonorDashboardPage() {
  const { state } = useAuth();
  const query = useDonorDashboard(state.user?.id ?? "");

  if (query.isPending) return <LoadingState message="Loading dashboard..." />;
  if (query.isError) return (
    <ErrorState message={normalizeApiError(query.error).message}
      onRetry={() => void query.refetch()} />
  );

  const { summary, recentListings, upcomingClaims } = query.data;

  const stats = [
    ["Active listings", summary.activeListings],
    ["Available portions", summary.availablePortions],
    ["Reserved portions", summary.reservedPortions],
    ["Collected portions", summary.collectedPortions],
    ["Completed collections", summary.completedCollections],
  ] as const;

  return (
    <div className="space-y-6">
      <ListingPageHeader
        title="Your contribution matters."
        description="Manage your food donations and track your impact."
        action={<ListingActionLink to={ROUTES.DONOR.CREATE_LISTING} primary>
          + Publish food
        </ListingActionLink>}
      />

      <section aria-label="Donation statistics" className="grid grid-cols-2 gap-3 xl:grid-cols-5">
        {stats.map(([label, value]) => (
          <Card key={label}>
            <p className="text-small text-content-secondary">{label}</p>
            <p className="numeric mt-2 text-number-lg font-bold text-brand">
              {formatQuantity(value)}
            </p>
          </Card>
        ))}
      </section>

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-heading-2">Recent listings</h2>
          <Link to={ROUTES.DONOR.LISTINGS} className="text-small font-semibold text-brand">
            View all
          </Link>
        </div>
        {recentListings.length === 0 ? (
          <EmptyState title="Start your first donation"
            description="Publish surplus food to make it available to receivers."
            action={<ListingActionLink to={ROUTES.DONOR.CREATE_LISTING} primary>
              Publish food
            </ListingActionLink>} />
        ) : (
          <div className="divide-y divide-border">
            {recentListings.map((listing) => (
              <Link key={listing.id}
                to={`${ROUTES.DONOR.LISTINGS}/${listing.id}`}
                className="flex flex-wrap items-center justify-between gap-3 py-4 hover:text-brand">
                <div>
                  <p className="font-semibold">{listing.title}</p>
                  <p className="text-small text-content-secondary">
                    {listing.availableQuantity} available / {listing.totalQuantity} total
                  </p>
                  <p className="text-caption text-content-secondary">
                    Deadline: {formatDateTime(listing.pickupDeadline)}
                  </p>
                </div>
                <ListingStatusBadge status={listing.status} />
              </Link>
            ))}
          </div>
        )}
      </Card>

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-heading-2">Upcoming pickups</h2>

          <Link
            to={ROUTES.DONOR.CLAIMS}
            className="text-small font-semibold text-brand hover:underline"
          >
            View all claims
          </Link>
        </div>
        {upcomingClaims.length === 0 ? (
          <EmptyState title="No upcoming pickups"
            description="Active reservations will appear here." />
        ) : (
          <div className="divide-y divide-border">
            {upcomingClaims.map((claim) => (
              <Link key={claim.id}
                to={`${ROUTES.DONOR.CLAIMS}/${encodeURIComponent(claim.id)}`}
                className="block py-4 hover:text-brand">
                <p className="font-semibold">{claim.listing.title}</p>
                <p className="text-small text-content-secondary">
                  {claim.receiver.profile?.organizationName ||
                    claim.receiver.profile?.displayName || "Receiver"}
                  {" - "}{claim.quantity} portions
                </p>
                <p className="text-caption text-content-secondary">
                  {formatDateTime(claim.listing.pickupDeadline)}
                </p>
              </Link>
            ))}
          </div>
        )}
      </Card>
      <PersonalImpactPanel />
    </div>
  );
}
