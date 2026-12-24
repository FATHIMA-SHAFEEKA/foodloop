import {
  ArrowRight,
  CalendarBlank,
  CheckCircle,
  Clock,
  MagnifyingGlass,
  MapPin,
  Package,
  Storefront,
} from "@phosphor-icons/react";
import { Link } from "react-router-dom";

import { ROUTES } from "../../app/route-paths";
import { useAuth } from "../../features/auth/hooks/useAuth";
import { useReceiverDashboard } from "../../features/listings/hooks/useListings";
import { useCurrentTime } from "../../features/listings/hooks/useCurrentTime";
import type { ReceiverDashboard } from "../../features/listings/types/listing.types";
import { PersonalImpactPanel } from "../../features/impact/components/PersonalImpactPanel";
import { ClaimStatusBadge } from "../../features/claims/components/ClaimStatusBadge";
import { FoodDiscoveryCard } from "../../features/listings/components/FoodDiscoveryCard";
import { formatDateTime, formatQuantity } from "../../features/listings/utils/listing-format";
import { LoadingState } from "../../components/feedback/LoadingState";
import { ErrorState } from "../../components/feedback/ErrorState";
import { EmptyState } from "../../components/feedback/EmptyState";
import { normalizeApiError } from "../../services/api-error";

import "../../styles/receiver-discovery.css";

function PickupOverview({ claims }: { claims: ReceiverDashboard["upcomingClaims"] }) {
  const now = useCurrentTime();
  const ordered = [...claims].sort(
    (a, b) => Date.parse(a.listing.pickupDeadline) - Date.parse(b.listing.pickupDeadline),
  );

  return (
    <section className="receiver-panel" aria-labelledby="receiver-pickups-heading">
      <div className="receiver-section-heading">
        <h2 id="receiver-pickups-heading">Upcoming pickups</h2>
        <Link className="receiver-text-link" to={ROUTES.RECEIVER.CLAIMS}>
          View all reservations <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
      {ordered.length === 0 ? (
        <div className="receiver-inline-empty">
          <span className="receiver-icon"><CalendarBlank size={24} aria-hidden="true" /></span>
          <div>
            <h3>No upcoming pickups</h3>
            <p>Your active food reservations will appear here.</p>
          </div>
        </div>
      ) : (
        <ul className="receiver-pickups">
          {ordered.map((claim) => {
            const remaining = Date.parse(claim.listing.pickupDeadline) - now;
            const urgency = remaining <= 0 ? "Deadline passed" : remaining <= 3_600_000 ? "Due within an hour" : null;
            return (
              <li key={claim.id} className="receiver-pickup">
                <div className="receiver-pickup-info">
                  <div className="receiver-pickup-title">
                    <h3>{claim.listing.title}</h3>
                    <ClaimStatusBadge status={claim.status} />
                  </div>
                  <p>{formatQuantity(claim.quantity)} reserved portions</p>
                  <p className="receiver-meta"><MapPin size={17} aria-hidden="true" />{claim.listing.publicLocation}</p>
                  <p className="receiver-meta">
                    <Clock size={17} aria-hidden="true" />
                    <span>Pickup by {formatDateTime(claim.listing.pickupDeadline)}</span>
                  </p>
                  {urgency && <p className="receiver-urgency">{urgency}</p>}
                </div>
                <Link
                  className="receiver-pickup-link"
                  to={`${ROUTES.RECEIVER.CLAIMS}/${encodeURIComponent(claim.id)}`}
                  aria-label={`View reservation: ${claim.listing.title}`}
                >
                  View reservation <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function ReceiverDashboardPage() {
  const { state } = useAuth();
  const query = useReceiverDashboard(state.user?.id ?? "");

  if (query.isPending) {
    return <LoadingState message="Loading dashboard..." />;
  }

  if (query.isError || !query.data) {
    return (
      <ErrorState
        message={normalizeApiError(query.error).message}
        onRetry={() => void query.refetch()}
      />
    );
  }

  const { summary, recommendedListings, upcomingClaims } = query.data;
  const metrics = [
    { label: "Available listings", value: summary.availableListings, icon: Storefront, tone: "blue" },
    { label: "Active reservations", value: summary.activeReservations, icon: Clock, tone: "amber" },
    { label: "Collected portions", value: summary.collectedPortions, icon: Package, tone: "green" },
    { label: "Completed collections", value: summary.completedCollections, icon: CheckCircle, tone: "green" },
  ] as const;

  return (
    <div className="receiver-workspace">
      <header className="receiver-hero">
        <div>
          <h1>Receiver dashboard</h1>
          <p>Discover surplus food, plan your pickups and keep track of the food you've collected.</p>
        </div>
        <Link to={ROUTES.RECEIVER.BROWSE} className="receiver-hero-action">
          <MagnifyingGlass size={20} aria-hidden="true" /> Browse food <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </header>

      <section aria-label="Receiver statistics" className="receiver-overview">
        <h2>Your overview</h2>
        <dl className="receiver-stat-grid">
          {metrics.map(({ label, value, icon: Icon, tone }) => (
            <div key={label} className="receiver-stat">
              <span className={`receiver-icon receiver-tone-${tone}`}><Icon size={22} aria-hidden="true" /></span>
              <dt>{label}</dt>
              <dd className="numeric">{formatQuantity(value)}</dd>
            </div>
          ))}
        </dl>
      </section>

      <PickupOverview claims={upcomingClaims} />

      <section className="receiver-recommendations" aria-labelledby="receiver-recommendations-heading">
        <div className="receiver-section-heading">
          <h2 id="receiver-recommendations-heading">Recommended food</h2>
          <Link to={ROUTES.RECEIVER.BROWSE} className="receiver-text-link">
            Explore all food <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
        {recommendedListings.length === 0 ? (
          <div className="receiver-panel">
            <EmptyState
              title="No available food yet"
              description="Check back when new food is published."
            />
          </div>
        ) : (
          <div className="receiver-food-grid">
            {recommendedListings.map((listing) => (
              <FoodDiscoveryCard key={listing.id} listing={listing} headingLevel={3} />
            ))}
          </div>
        )}
      </section>

      <PersonalImpactPanel />
    </div>
  );
}
