import { ArrowLeft, CalendarBlank, CheckCircle, Clock, MapPin, Package, Receipt } from "@phosphor-icons/react";
import { Link, useParams } from "react-router-dom";

import { ROUTES } from "../../app/route-paths";
import { usePendingClaim } from "../../features/claims/utils/pending-claim";
import { ClaimRecoveryPanel } from "../../features/claims/components/ClaimRecoveryPanel";
import { PickupInformationCard } from "../../features/claims/components/PickupInformationCard";
import { CancelReservationCard } from "../../features/claims/components/CancelReservationCard";
import { useAuth } from "../../features/auth/hooks/useAuth";
import { useClaimDetails } from "../../features/claims/hooks/useClaims";
import { ClaimStatusBadge } from "../../features/claims/components/ClaimStatusBadge";
import { formatDateTime, formatQuantity } from "../../features/listings/utils/listing-format";
import { normalizeApiError } from "../../services/api-error";
import { LoadingState } from "../../components/feedback/LoadingState";
import { ErrorState } from "../../components/feedback/ErrorState";
import "../../styles/receiver-discovery.css";
import "../../styles/receiver-workflows.css";

export function ReservationDetailsPage() {
  const { id = "" } = useParams<{ id: string }>();
  const { state } = useAuth();
  const userId = state.user?.id ?? "";
  const query = useClaimDetails(userId, id);
  const recovery = usePendingClaim(userId, "cancel", id);

  if (recovery.request || recovery.invalid) {
    return <ClaimRecoveryPanel key={`${userId}:${id}`} userId={userId} id={id} operation="cancel" />;
  }

  if (!id) return <ErrorState message="Reservation not found." />;
  if (query.isPending) return <LoadingState message="Loading reservation details..." />;
  if (query.isError) {
    return <ErrorState message={normalizeApiError(query.error).message} onRetry={() => void query.refetch()} />;
  }

  const claim = query.data;
  const donor = claim.listing.donor.profile;

  return (
    <div className="receiver-workspace reservation-workspace">
      <Link to={ROUTES.RECEIVER.CLAIMS} className="receiver-text-link receiver-back">
        <ArrowLeft size={18} aria-hidden="true" /> Back to reservations
      </Link>
      <header className="space-y-2">
        <div className="receiver-section-heading">
          <h1 className="text-heading-1">Reservation details</h1>
          <ClaimStatusBadge status={claim.status} />
        </div>
        <p className="text-small text-content-secondary reservation-reference">
          Reference: <span>{claim.id}</span>
        </p>
      </header>

      <div className="reservation-detail-grid">
        <div className="reservation-detail-main">
          <section className="receiver-panel" aria-label="Reservation summary">
            <div>
              <h2 className="text-heading-2">{claim.listing.title}</h2>
              <p className="receiver-food-donor">{donor?.organizationName || donor?.displayName || "Food donor"}</p>
            </div>
            <dl className="reservation-summary-grid">
              <div className="reservation-quantity">
                <Package size={23} aria-hidden="true" />
                <dt>Reserved portions</dt>
                <dd className="numeric reservation-number">{formatQuantity(claim.quantity)}</dd>
              </div>
              <div>
                <Clock size={21} aria-hidden="true" />
                <dt>Pickup deadline</dt>
                <dd>{formatDateTime(claim.listing.pickupDeadline)}</dd>
              </div>
              <div>
                <MapPin size={21} aria-hidden="true" />
                <dt>Pickup area</dt>
                <dd>{claim.listing.publicLocation}</dd>
              </div>
              <div>
                <CalendarBlank size={21} aria-hidden="true" />
                <dt>Reservation created</dt>
                <dd>{formatDateTime(claim.reservedAt)}</dd>
              </div>
            </dl>
          </section>

          {claim.collection && (
            <section className="receiver-panel reservation-receipt" aria-labelledby="reservation-receipt-heading">
              <div className="reservation-panel-heading">
                <span className="receiver-icon receiver-tone-green"><CheckCircle size={23} aria-hidden="true" /></span>
                <div>
                  <h2 id="reservation-receipt-heading" className="text-heading-2">Collection receipt</h2>
                  <p className="text-small text-content-secondary">Collection recorded successfully.</p>
                </div>
              </div>
              <div className="reservation-receipt-count">
                <strong className="numeric">{formatQuantity(claim.collection.quantity)}</strong>
                <span>Portions collected</span>
              </div>
              <p className="text-small">Collected on {formatDateTime(claim.collection.collectedAt)}</p>
              <p className="reservation-reference text-caption text-content-secondary">
                <Receipt size={16} aria-hidden="true" /> Receipt: {claim.collection.id}
              </p>
            </section>
          )}

          {claim.status === "EXPIRED" && (
            <section className="receiver-panel reservation-expired-panel" aria-labelledby="reservation-expired-heading">
              <div className="reservation-panel-heading">
                <span className="receiver-icon receiver-tone-amber"><Clock size={23} aria-hidden="true" /></span>
                <div>
                  <h2 id="reservation-expired-heading" className="text-heading-2">Pickup window expired</h2>
                  <p className="text-small text-content-secondary">This reservation is no longer active. Browse food to find other available listings.</p>
                </div>
              </div>
              <Link to={ROUTES.RECEIVER.BROWSE} className="receiver-pickup-link">Browse available food</Link>
            </section>
          )}

          {claim.status === "RESERVED" && (
            <PickupInformationCard
              key={`${userId}:${claim.id}:pickup`}
              userId={userId}
              claimId={claim.id}
              permitted={claim.permissions.canViewPickup}
              pickupDeadline={claim.listing.pickupDeadline}
            />
          )}

          <CancelReservationCard
            key={`${userId}:${claim.id}:cancel`}
            userId={userId}
            claimId={claim.id}
            status={claim.status}
            permitted={claim.permissions.canCancel}
            pickupDeadline={claim.listing.pickupDeadline}
          />
        </div>

        <aside className="receiver-panel reservation-activity" aria-labelledby="reservation-activity-heading">
          <h2 id="reservation-activity-heading" className="text-heading-2">Reservation activity</h2>
          <ol className="reservation-timeline">
            <li>
              <span className="reservation-timeline-dot" aria-hidden="true" />
              <div><p className="font-semibold">Reservation created</p><p>{formatDateTime(claim.reservedAt)}</p></div>
            </li>
            {claim.collectedAt && (
              <li data-tone="success">
                <span className="reservation-timeline-dot" aria-hidden="true" />
                <div><p className="font-semibold">Food collected</p><p>{formatDateTime(claim.collectedAt)}</p></div>
              </li>
            )}
            {claim.cancelledAt && (
              <li data-tone="neutral">
                <span className="reservation-timeline-dot" aria-hidden="true" />
                <div><p className="font-semibold">Reservation cancelled</p><p>{formatDateTime(claim.cancelledAt)}</p></div>
              </li>
            )}
            {claim.expiredAt && (
              <li data-tone="warning">
                <span className="reservation-timeline-dot" aria-hidden="true" />
                <div><p className="font-semibold">Reservation expired</p><p>{formatDateTime(claim.expiredAt)}</p></div>
              </li>
            )}
          </ol>
        </aside>
      </div>
    </div>
  );
}
