import { ArrowLeft, ArrowRight, CheckCircle, Clock, MapPin, Package, ShieldCheck } from "@phosphor-icons/react";
import { Link } from "react-router-dom";
import "../../styles/receiver-discovery.css";
import "../../styles/receiver-workflows.css";
import { ListingGallery } from "../../features/images/ListingGallery";
import { usePendingClaim } from "../../features/claims/utils/pending-claim";
import { ClaimRecoveryPanel } from "../../features/claims/components/ClaimRecoveryPanel";
import { useState } from "react";
import { ReservationForm } from "../../features/claims/components/ReservationForm";
import type { CreatedClaim } from "../../features/claims/types/claim.types";

import { useCurrentTime } from "../../features/listings/hooks/useCurrentTime";
import { useParams } from "react-router-dom";
import { ROUTES } from "../../app/route-paths";
import { useAuth } from "../../features/auth/hooks/useAuth";
import { usePublicListing } from "../../features/listings/hooks/useListings";
import { ListingPageHeader } from "../../features/listings/components/ListingPageHeader";
import { ListingActionLink } from "../../features/listings/components/ListingActionLink";
import {
  dietaryLabels,
  formatDateTime,
  formatQuantity,
} from "../../features/listings/utils/listing-format";
import { LoadingState } from "../../components/feedback/LoadingState";
import { ErrorState } from "../../components/feedback/ErrorState";
import { normalizeApiError } from "../../services/api-error";

export function FoodDetailsPage() {
  const [confirmation, setConfirmation] = useState<CreatedClaim | null>(null);
  const now = useCurrentTime();
  const { id = "" } = useParams();
  const { state } = useAuth();

  const query = usePublicListing(state.user?.id ?? "", id);
  const recovery = usePendingClaim(state.user?.id ?? "", "reserve", id);

  if (confirmation && confirmation.listingId === id) {
    return (
      <div className="receiver-workspace reservation-workspace reservation-confirmation">
        <section className="receiver-panel reservation-confirmation-panel">
          <span className="reservation-success-icon"><CheckCircle size={42} weight="fill" aria-hidden="true" /></span>
          <ListingPageHeader
            title="Reservation confirmed"
            description="Your food reservation has been successfully created."
          />
          <p role="status" className="reservation-success-text">Reservation successful</p>
          <div className="reservation-receipt-count">
            <strong className="numeric">{formatQuantity(confirmation.quantity)}</strong>
            <span>Portions reserved</span>
          </div>
          <p className="text-small text-content-secondary">
            View your reservation to check the pickup deadline and securely access your pickup information.
          </p>
          <div className="reservation-confirmation-actions">
            <Link
              to={`${ROUTES.RECEIVER.CLAIMS}/${encodeURIComponent(confirmation.id)}`}
              className="receiver-food-action"
            >
              View reservation <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <Link to={ROUTES.RECEIVER.CLAIMS} className="receiver-pickup-link">My reservations</Link>
            <Link to={ROUTES.RECEIVER.BROWSE} className="receiver-text-link justify-center">Continue browsing</Link>
          </div>
        </section>
      </div>
    );
  }

  if (recovery.request || recovery.invalid) {
    return <ClaimRecoveryPanel key={`${state.user?.id ?? ""}:${id}`} userId={state.user?.id ?? ""} id={id} operation="reserve" onReserved={setConfirmation} />;
  }

  if (!id) {
    return <ErrorState message="Food listing not found." />;
  }

  if (query.isPending) {
    return <LoadingState message="Loading food details..." />;
  }

  if (query.isError) {
    const error = normalizeApiError(query.error);

    return (
      <div className="space-y-4">
        <ListingActionLink to={ROUTES.RECEIVER.BROWSE}>
          Back to browse
        </ListingActionLink>

        <ErrorState
          title={
            error.kind === "not-found"
              ? "Food is no longer available"
              : "Unable to load food details"
          }
          message={
            error.kind === "not-found"
              ? "This listing is unavailable or no longer eligible for discovery."
              : error.message
          }
          onRetry={() => void query.refetch()}
        />
      </div>
    );
  }

  const listing = query.data;

  const available =
    listing.status === "ACTIVE" &&
    listing.availableQuantity > 0 &&
    new Date(listing.pickupDeadline).getTime() > now;

  const donorName =
    listing.donor.profile?.organizationName ||
    listing.donor.profile?.displayName ||
    "Food donor";

  const foodFields = [
    ["Category", listing.category.name],
    ["Dietary type", dietaryLabels[listing.dietaryType]],
    ["Description", listing.description],
    ["Allergen information", listing.allergenInformation],
    ["Storage information", listing.storageInformation],
    ["Handling instructions", listing.handlingInstructions],
    ["Prepared at", formatDateTime(listing.preparedAt)],
    ["Packaged at", formatDateTime(listing.packagedAt)],
  ];

  return (
    <div className="receiver-workspace receiver-details">
      <Link className="receiver-text-link receiver-back" to={ROUTES.RECEIVER.BROWSE}>
        <ArrowLeft size={18} aria-hidden="true" /> Back to browse
      </Link>

      <ListingPageHeader
        title={listing.title}
        description={`Published by ${donorName}`}
      />

      <div className="receiver-detail-grid">
        <section className="receiver-panel receiver-detail-photo-panel" aria-label="Food photographs">
          <div className="receiver-detail-gallery">
            <ListingGallery listingId={listing.id} />
          </div>
        </section>

        <section className="receiver-panel receiver-detail-availability" aria-labelledby="receiver-availability-heading">
          <div className="receiver-section-heading">
            <h2 id="receiver-availability-heading">Availability</h2>
            <span className={available ? "receiver-available" : "receiver-urgency"}>
              {available ? "Currently available" : "Currently unavailable"}
            </span>
          </div>
          <div className="receiver-detail-quantity">
            <span className="receiver-icon"><Package size={24} aria-hidden="true" /></span>
            <div>
              <strong className="numeric">{formatQuantity(available ? listing.availableQuantity : 0)}</strong>
              <span>Available portions</span>
            </div>
          </div>
          <h3 className="receiver-subheading">Pickup information</h3>
          <dl className="receiver-food-meta">
            <div>
              <MapPin size={20} aria-hidden="true" />
              <div><dt>Public area</dt><dd>{listing.publicLocation}</dd></div>
            </div>
            <div>
              <Clock size={20} aria-hidden="true" />
              <div><dt>Pickup deadline</dt><dd>{formatDateTime(listing.pickupDeadline)}</dd></div>
            </div>
          </dl>
          <p className="text-small text-content-secondary">
            Private pickup information is not displayed during food discovery.
          </p>
        </section>

        <section className="receiver-panel receiver-detail-information" aria-labelledby="receiver-food-information">
          <div className="receiver-section-heading">
            <h2 id="receiver-food-information">Food information</h2>
          </div>

          <dl className="receiver-detail-fields">
            {foodFields.map(([label, value]) => (
              <div key={label} className="receiver-detail-field">
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>

          <div className="receiver-safety-note">
            <ShieldCheck size={22} aria-hidden="true" />
            <div>
              <h3>Food safety notice</h3>
              <p>
                Dietary and allergen information is supplied by the donor
                and has not been independently verified. Confirm suitability
                before consuming food.
              </p>
            </div>
          </div>
        </section>

        <div className="receiver-detail-reservation">
          <ReservationForm
            key={`${state.user?.id ?? ""}:${listing.id}`}
            userId={state.user?.id ?? ""}
            listing={listing}
            available={available}
            onReserved={setConfirmation}
          />
        </div>
      </div>
    </div>
  );
}
