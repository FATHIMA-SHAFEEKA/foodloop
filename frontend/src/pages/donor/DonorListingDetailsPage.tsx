import { ListingImageManager } from "../../features/images/ListingImageManager";
import { useParams } from "react-router-dom";
import { ROUTES } from "../../app/route-paths";
import { useAuth } from "../../features/auth/hooks/useAuth";
import { useOwnedListing } from "../../features/listings/hooks/useListings";
import { ListingPageHeader } from "../../features/listings/components/ListingPageHeader";
import { ListingActionLink } from "../../features/listings/components/ListingActionLink";
import { ListingStatusBadge } from "../../features/listings/components/ListingStatusBadge";
import { ListingInventory } from "../../features/listings/components/ListingInventory";
import { AssociatedClaims } from "../../features/listings/components/AssociatedClaims";
import { CancelListingDialog } from "../../features/listings/components/CancelListingDialog";
import { formatDateTime, dietaryLabels, canModifyListing } from "../../features/listings/utils/listing-format";
import { Card } from "../../components/ui/Card";
import { LoadingState } from "../../components/feedback/LoadingState";
import { ErrorState } from "../../components/feedback/ErrorState";
import { normalizeApiError } from "../../services/api-error";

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
  const fields = [
    ["Category", listing.category.name],
    ["Dietary type", dietaryLabels[listing.dietaryType]],
    ["Description", listing.description],
    ["Allergen information", listing.allergenInformation],
    ["Storage information", listing.storageInformation],
    ["Handling instructions", listing.handlingInstructions],
    ["Prepared at", formatDateTime(listing.preparedAt)],
    ["Packaged at", formatDateTime(listing.packagedAt)],
    ["Pickup deadline", formatDateTime(listing.pickupDeadline)],
    ["Public location", listing.publicLocation],
    ["Private pickup address", listing.pickupAddress],
    ["Pickup instructions", listing.pickupInstructions ?? "Not specified"],
  ];

  return (
    <div className="space-y-6">
      <ListingActionLink to={ROUTES.DONOR.LISTINGS}>Back to listings</ListingActionLink>
      <ListingPageHeader title={listing.title}
        description="Listing information, inventory and reservations."
        action={<ListingStatusBadge status={listing.status} />} />

      <Card className="space-y-4">
        <h2 className="text-heading-2">Inventory</h2>
        <ListingInventory listing={listing} />
        {!canModifyListing(listing) && (
          <p className="text-small text-content-secondary">
            This listing is no longer editable.
          </p>
        )}
      </Card>

      <Card className="space-y-4">
        <h2 className="text-heading-2">Food and pickup information</h2>
        <dl className="grid gap-5 sm:grid-cols-2">
          {fields.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-caption font-semibold text-content-secondary">{label}</dt>
              <dd className="mt-1 whitespace-pre-wrap break-words">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <ListingImageManager key={listing.id} listingId={listing.id} editable={canModifyListing(listing)} />

      <AssociatedClaims key={listing.id} userId={userId} listingId={listing.id} />

      <Card className="space-y-4">
        <h2 className="text-heading-2">Manage listing</h2>
        {canModifyListing(listing) && (
          <ListingActionLink to={`${ROUTES.DONOR.LISTINGS}/${listing.id}/edit`}>
            Edit listing
          </ListingActionLink>
        )}
        <CancelListingDialog key={listing.id} userId={userId} listing={listing} />
      </Card>
    </div>
  );
}
