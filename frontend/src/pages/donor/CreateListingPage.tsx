import { useNavigate } from "react-router-dom";
import { ROUTES } from "../../app/route-paths";
import { useAuth } from "../../features/auth/hooks/useAuth";
import {
  useCategories,
  usePublishListing,
} from "../../features/listings/hooks/useListings";
import { createListingRequestSchema } from "../../features/listings/schemas/listing-input.schemas";
import { ListingForm } from "../../features/listings/components/ListingForm";
import { DonorWorkflowHeader } from "../../features/listings/components/DonorWorkflowHeader";
import { LoadingState } from "../../components/feedback/LoadingState";
import { ErrorState } from "../../components/feedback/ErrorState";
import { normalizeApiError } from "../../services/api-error";
import "../../styles/donor-workflows.css";

export function CreateListingPage() {
  const { state } = useAuth();
  const userId = state.user?.id ?? "";
  const navigate = useNavigate();

  const categories = useCategories(userId);
  const mutation = usePublishListing(userId);

  if (categories.isPending) return <LoadingState />;

  if (categories.isError) return (
    <ErrorState
      message={normalizeApiError(categories.error).message}
      onRetry={() => void categories.refetch()}
    />
  );

  return (
    <div className="donor-workflow donor-workflow-form-page">
      <DonorWorkflowHeader
        title="Publish surplus food"
        description="Share accurate food and pickup information with receivers."
        back={{ to: ROUTES.DONOR.LISTINGS, label: "Back to listings" }}
      />

      {categories.data.length === 0 ? (
        <ErrorState message="No active food categories are available." />
      ) : (
        <ListingForm
          categories={categories.data}
          onSubmit={async (input, key) => {
            const result = await mutation.mutateAsync({
              input: createListingRequestSchema.parse(input),
              key,
            });

            navigate(`${ROUTES.DONOR.LISTINGS}/${result.id}`, {
              replace: true,
            });
          }}
        />
      )}
    </div>
  );
}
