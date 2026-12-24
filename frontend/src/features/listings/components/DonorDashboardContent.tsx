import {
  ArrowRight,
  CalendarBlank,
  CheckCircle,
  Clock,
  Package,
  Plus,
  Storefront,
  WarningCircle,
} from "@phosphor-icons/react";
import { Link } from "react-router-dom";

import { ROUTES } from "../../../app/route-paths";
import { PersonalImpactPanel } from "../../impact/components/PersonalImpactPanel";
import { ClaimStatusBadge } from "../../claims/components/ClaimStatusBadge";
import { useCurrentTime } from "../hooks/useCurrentTime";
import type { DonorDashboard } from "../types/listing.types";
import { formatDateTime, formatQuantity } from "../utils/listing-format";
import { ListingStatusBadge } from "./ListingStatusBadge";

type DashboardSummary = DonorDashboard["summary"];
type UpcomingClaim = DonorDashboard["upcomingClaims"][number];
type RecentListing = DonorDashboard["recentListings"][number];

function DonorOverview({ summary }: { summary: DashboardSummary }) {
  const metrics = [
    { label: "Active listings", value: summary.activeListings, icon: Storefront, tone: "blue" },
    { label: "Available portions", value: summary.availablePortions, icon: Package, tone: "blue" },
    { label: "Reserved portions", value: summary.reservedPortions, icon: Clock, tone: "amber" },
    { label: "Collected portions", value: summary.collectedPortions, icon: CheckCircle, tone: "green" },
  ] as const;

  return (
    <section aria-label="Donation statistics" className="donor-overview">
      <div className="donor-overview-heading">
        <h2>Your overview</h2>
        <p>
          <strong className="numeric">{formatQuantity(summary.completedCollections)}</strong>
          {" completed collections"}
        </p>
      </div>
      <dl className="donor-stat-grid">
        {metrics.map(({ label, value, icon: Icon, tone }) => (
          <div className="donor-stat" key={label}>
            <span className={`donor-stat-icon donor-tone-${tone}`}>
              <Icon size={22} aria-hidden="true" />
            </span>
            <dt>{label}</dt>
            <dd className="numeric">{formatQuantity(value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function pickupDeadlineLabel(deadline: string, now: number) {
  const remaining = Date.parse(deadline) - now;
  if (remaining <= 0) return "Deadline passed";
  if (remaining <= 60 * 60 * 1000) return "Due within an hour";
  return undefined;
}

function UpcomingPickups({ claims }: { claims: UpcomingClaim[] }) {
  const now = useCurrentTime();
  const ordered = [...claims].sort(
    (first, second) =>
      Date.parse(first.listing.pickupDeadline) - Date.parse(second.listing.pickupDeadline),
  );

  return (
    <section aria-labelledby="donor-pickups-heading" className="donor-panel">
      <div className="donor-panel-heading">
        <h2 id="donor-pickups-heading">Upcoming pickups</h2>
        <Link to={ROUTES.DONOR.CLAIMS} className="donor-text-link" aria-label="View all reservations">
          View all <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>

      {ordered.length === 0 ? (
        <div className="donor-inline-empty">
          <span className="donor-empty-icon">
            <CalendarBlank size={26} aria-hidden="true" />
          </span>
          <div>
            <h3>No upcoming pickups</h3>
            <p>Reservations will appear here when someone claims your food.</p>
          </div>
        </div>
      ) : (
        <ul className="donor-pickup-list">
          {ordered.map((claim) => {
            const deadlineLabel = pickupDeadlineLabel(claim.listing.pickupDeadline, now);
            const receiver = claim.receiver.profile?.organizationName?.trim()
              || claim.receiver.profile?.displayName?.trim()
              || "Receiver";

            return (
              <li
                key={claim.id}
                className={`donor-pickup${deadlineLabel ? " donor-pickup-urgent" : ""}`}
              >
                <div className="donor-pickup-top">
                  <div className="donor-pickup-copy">
                    <h3>{claim.listing.title}</h3>
                    <p>{receiver} · {formatQuantity(claim.quantity)} reserved portions</p>
                  </div>
                  <ClaimStatusBadge status={claim.status} />
                </div>
                <div className="donor-pickup-deadline">
                  <Clock size={18} aria-hidden="true" />
                  <div>
                    <p>Pickup deadline: <time dateTime={claim.listing.pickupDeadline}>
                      {formatDateTime(claim.listing.pickupDeadline)}
                    </time></p>
                    {deadlineLabel && <p className="donor-deadline-alert">{deadlineLabel}</p>}
                  </div>
                </div>
                <Link
                  to={`${ROUTES.DONOR.CLAIMS}/${encodeURIComponent(claim.id)}`}
                  aria-label={`Manage pickup: ${claim.listing.title}`}
                  className="donor-button donor-button-primary donor-pickup-action"
                >
                  Manage pickup <ArrowRight size={17} aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function RecentListingCard({ listing }: { listing: RecentListing }) {
  const quantities = [
    { label: "Available", value: listing.availableQuantity, tone: "blue" },
    { label: "Reserved", value: listing.reservedQuantity, tone: "amber" },
    { label: "Collected", value: listing.collectedQuantity, tone: "green" },
    { label: "Unavailable", value: listing.unavailableQuantity, tone: "neutral" },
  ] as const;
  const hasInventory = quantities.some((item) => item.value > 0);

  return (
    <article aria-label={listing.title} className="donor-recent-card">
      <div className="donor-recent-top">
        <div className="donor-recent-title">
          <h3>{listing.title}</h3>
          <p>{formatQuantity(listing.totalQuantity)} total portions</p>
        </div>
        <ListingStatusBadge status={listing.status} />
      </div>
      {hasInventory && (
        <div className="donor-inventory-bar" aria-hidden="true">
          {quantities.filter((item) => item.value > 0).map((item) => (
            <span
              key={item.label}
              className={`donor-inventory-${item.tone}`}
              style={{ flexGrow: item.value, flexBasis: 0 }}
            />
          ))}
        </div>
      )}
      <dl className="donor-inventory-counts">
        {quantities.map((item) => (
          <div key={item.label}>
            <dt>
              <span className={`donor-inventory-dot donor-inventory-${item.tone}`} aria-hidden="true" />
              {item.label}
            </dt>
            <dd className="numeric">{formatQuantity(item.value)}</dd>
          </div>
        ))}
      </dl>
      <div className="donor-recent-footer">
        <p><Clock size={16} aria-hidden="true" />
          <span>Deadline: <time dateTime={listing.pickupDeadline}>{formatDateTime(listing.pickupDeadline)}</time></span>
        </p>
        <Link
          className="donor-text-link"
          to={`${ROUTES.DONOR.LISTINGS}/${encodeURIComponent(listing.id)}`}
          aria-label={`View listing: ${listing.title}`}
        >
          View listing <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

function RecentListings({ listings }: { listings: RecentListing[] }) {
  return (
    <section aria-labelledby="donor-listings-heading" className="donor-panel">
      <div className="donor-panel-heading">
        <h2 id="donor-listings-heading">Recent listings</h2>
        <Link to={ROUTES.DONOR.LISTINGS} className="donor-text-link" aria-label="View all listings">
          View all <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
      {listings.length === 0 ? (
        <div className="donor-inline-empty donor-listings-empty">
          <span className="donor-empty-icon">
            <Package size={26} aria-hidden="true" />
          </span>
          <div>
            <h3>Start your first donation</h3>
            <p>Make your surplus food available for collection.</p>
            <Link to={ROUTES.DONOR.CREATE_LISTING} className="donor-text-link">
              Publish your first listing <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="donor-recent-list">
          {listings.map((listing) => <RecentListingCard key={listing.id} listing={listing} />)}
        </div>
      )}
    </section>
  );
}

interface DonorDashboardContentProps {
  dashboard: DonorDashboard;
  refreshFailed: boolean;
  isRefreshing: boolean;
  onRefresh: () => void;
}

export function DonorDashboardContent({
  dashboard,
  refreshFailed,
  isRefreshing,
  onRefresh,
}: DonorDashboardContentProps) {
  return (
    <div className="donor-dashboard">
      <header className="donor-hero">
        <div>
          <h1>Your contribution matters.</h1>
          <p>Share surplus food, coordinate pickups and see the impact of every collection.</p>
        </div>
        <Link to={ROUTES.DONOR.CREATE_LISTING} className="donor-button donor-button-light">
          <Plus size={20} aria-hidden="true" /> Publish food
        </Link>
      </header>

      {refreshFailed && (
        <div className="donor-refresh-warning" role="status">
          <WarningCircle size={22} aria-hidden="true" />
          <p>Couldn't refresh your dashboard. The information shown may be out of date.</p>
          <button className="donor-text-link" type="button" disabled={isRefreshing} onClick={onRefresh}>
            {isRefreshing ? "Refreshing…" : "Try again"}
          </button>
        </div>
      )}

      <DonorOverview summary={dashboard.summary} />

      <div className="donor-dashboard-body">
        <div className="donor-dashboard-activity">
          <UpcomingPickups claims={dashboard.upcomingClaims} />
          <RecentListings listings={dashboard.recentListings} />
        </div>
        <PersonalImpactPanel variant="dashboard" />
      </div>
    </div>
  );
}

export function DonorDashboardSkeleton() {
  return (
    <div className="donor-dashboard" role="status" aria-busy="true">
      <span className="sr-only">Loading dashboard...</span>
      <div aria-hidden="true" className="donor-dashboard-skeleton">
        <div className="donor-skeleton-block donor-skeleton-hero" />
        <div className="donor-stat-grid">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="donor-skeleton-block donor-skeleton-stat" />
          ))}
        </div>
        <div className="donor-dashboard-body">
          <div className="donor-dashboard-activity">
            <div className="donor-skeleton-block donor-skeleton-panel" />
            <div className="donor-skeleton-block donor-skeleton-panel" />
          </div>
          <div className="donor-skeleton-block donor-skeleton-panel" />
        </div>
      </div>
    </div>
  );
}
