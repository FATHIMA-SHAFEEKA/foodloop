import { CalendarBlank, MapPin, PencilSimple, WarningCircle } from "@phosphor-icons/react";
import { Link, useParams } from "react-router-dom";
import { ListingImageManager } from "../../features/images/ListingImageManager";
import { ROUTES } from "../../app/route-paths";
import { useAuth } from "../../features/auth/hooks/useAuth";
import { useOwnedListing } from "../../features/listings/hooks/useListings";
import { DonorWorkflowHeader } from "../../features/listings/components/DonorWorkflowHeader";
import { ListingStatusBadge } from "../../features/listings/components/ListingStatusBadge";
import { ListingInventory } from "../../features/listings/components/ListingInventory";
import { AssociatedClaims } from "../../features/listings/components/AssociatedClaims";
import { CancelListingDialog } from "../../features/listings/components/CancelListingDialog";
import { formatDateTime, dietaryLabels, canModifyListing } from "../../features/listings/utils/listing-format";
import { LoadingState } from "../../components/feedback/LoadingState";
import { ErrorState } from "../../components/feedback/ErrorState";
import { normalizeApiError } from "../../services/api-error";
import "../../styles/donor-workflows.css";

function DetailsFields({ fields }: { fields: Array<[string, string]> }) {
  return (
    <dl className="donor-detail-fields">
      {fields.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function DonorListingDetailsPage() {
  const { id = "" } = useParams();
  const { state } = useAuth();
  const userId = state.user?.id ?? "";
  const query = useOwnedListing(userId, id);

  if (!id) return <ErrorState message="Listing not found." />;
  if (query.isPending) return <LoadingState />;
  if (query.isError) return (
    <ErrorState message={normalizeApiError(query.error).message}
      onRetry={() => void query.refetch()} />
  );

  const listing = query.data;
  const editable = canModifyListing(listing);

  return (
    <div className="donor-workflow">
      <DonorWorkflowHeader
        title={listing.title}
        description={listing.category.name}
        back={{ to: ROUTES.DONOR.LISTINGS, label: "Back to listings" }}
        action={<div className="donor-detail-header-actions">
          <ListingStatusBadge status={listing.status} />
          {editable && (
            <Link to={`${ROUTES.DONOR.LISTINGS}/${encodeURIComponent(listing.id)}/edit`}
              className="donor-workflow-button donor-workflow-button-primary">
              <PencilSimple size={18} aria-hidden="true" /> Edit listing
            </Link>
          )}
        </div>}
      />

      <section className="donor-workflow-panel" aria-labelledby="listing-inventory-heading">
        <h2 id="listing-inventory-heading" className="donor-workflow-heading">Inventory</h2>
        <ListingInventory listing={listing} variant="visual" />
        {!editable && <p className="donor-workflow-notice">This listing is no longer editable.</p>}
      </section>

      <div className="donor-listing-detail-grid">
        <section className="donor-workflow-panel donor-detail-pickup" aria-labelledby="listing-pickup-heading">
          <h2 id="listing-pickup-heading" className="donor-workflow-heading">Pickup information</h2>
          <div className="donor-pickup-summary">
            <span className="donor-workflow-icon"><CalendarBlank size={22} aria-hidden="true" /></span>
            <div><p>Pickup deadline</p><strong>{formatDateTime(listing.pickupDeadline)}</strong></div>
          </div>
          <div className="donor-pickup-summary">
            <span className="donor-workflow-icon"><MapPin size={22} aria-hidden="true" /></span>
            <div><p>Public location</p><strong>{listing.publicLocation}</strong></div>
          </div>
          <DetailsFields fields={[
            ["Private pickup address", listing.pickupAddress],
            ["Pickup instructions", listing.pickupInstructions ?? "Not specified"],
          ]} />
        </section>

        <div className="donor-workflow-stack donor-detail-main">
          <AssociatedClaims key={listing.id} userId={userId} listingId={listing.id} />

          <section className="donor-workflow-panel" aria-labelledby="listing-food-heading">
            <h2 id="listing-food-heading" className="donor-workflow-heading">Food information</h2>
            <DetailsFields fields={[
              ["Category", listing.category.name],
              ["Dietary type", dietaryLabels[listing.dietaryType]],
              ["Description", listing.description],
              ["Allergen information", listing.allergenInformation],
              ["Storage information", listing.storageInformation],
              ["Handling instructions", listing.handlingInstructions],
              ["Prepared at", formatDateTime(listing.preparedAt)],
              ["Packaged at", formatDateTime(listing.packagedAt)],
            ]} />
          </section>

          <ListingImageManager key={listing.id} listingId={listing.id} editable={editable} />
        </div>

        <section className="donor-workflow-panel donor-danger-panel donor-detail-manage" aria-labelledby="manage-listing-heading">
          <div className="donor-workflow-section-heading">
            <WarningCircle size={23} aria-hidden="true" />
            <h2 id="manage-listing-heading">Manage listing</h2>
          </div>
          {editable && <p className="donor-workflow-muted">Cancellation removes this listing from discovery and cancels its active reservations.</p>}
          <CancelListingDialog key={listing.id} userId={userId} listing={listing} />
          {!editable && <p className="donor-workflow-muted">No further listing changes are available.</p>}
        </section>
      </div>
    </div>
  );
}
