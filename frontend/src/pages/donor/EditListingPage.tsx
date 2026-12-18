import { useNavigate, useParams } from "react-router-dom";
import { ROUTES } from "../../app/route-paths";
import { useAuth } from "../../features/auth/hooks/useAuth";
import {
  useCategories,
  useOwnedListing,
  useEditListing,
} from "../../features/listings/hooks/useListings";
import { ListingForm } from "../../features/listings/components/ListingForm";
import { ListingPageHeader } from "../../features/listings/components/ListingPageHeader";
import { ListingActionLink } from "../../features/listings/components/ListingActionLink";
import { canModifyListing } from "../../features/listings/utils/listing-format";
import { LoadingState } from "../../components/feedback/LoadingState";
import { ErrorState } from "../../components/feedback/ErrorState";
import { normalizeApiError } from "../../services/api-error";

export function EditListingPage() {
  const { id = "" } = useParams();
  const { state } = useAuth();
  const userId = state.user?.id ?? "";
  const navigate = useNavigate();

  const categories = useCategories(userId);
  const query = useOwnedListing(userId, id);
  const mutation = useEditListing(userId);

  if (!id) return <ErrorState message="Listing not found." />;

  if (categories.isPending || query.isPending) {
    return <LoadingState />;
  }

  if (categories.isError || query.isError) {
    return (
      <ErrorState
        message={normalizeApiError(query.error ?? categories.error).message}
        onRetry={() => {
          void categories.refetch();
          void query.refetch();
        }}
      />
    );
  }

  const listing = query.data;
  const detailsPath = `${ROUTES.DONOR.LISTINGS}/${id}`;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <ListingActionLink to={detailsPath}>
        Back to listing
      </ListingActionLink>

      <ListingPageHeader
        title="Edit food listing"
        description={listing.title}
      />

      {!canModifyListing(listing) ? (
        <ErrorState message="This listing is no longer editable." />
      ) : (
        <ListingForm
          key={listing.id}
          listing={listing}
          categories={categories.data}
          onSubmit={async (input, key) => {
            await mutation.mutateAsync({ id, input, key });
            navigate(detailsPath, { replace: true });
          }}
        />
      )}
    </div>
  );
}
