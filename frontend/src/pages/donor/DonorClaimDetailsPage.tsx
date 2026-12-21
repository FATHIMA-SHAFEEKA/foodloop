import { Link, useParams } from "react-router-dom";

import { ROUTES } from "../../app/route-paths";
import { useAuth } from "../../features/auth/hooks/useAuth";

import { ClaimInformation } from "../../features/claims/components/DonorClaimDetails";

import { ListingPageHeader } from "../../features/listings/components/ListingPageHeader";

import { Card } from "../../components/ui/Card";
import { ErrorState } from "../../components/feedback/ErrorState";

export function DonorClaimDetailsPage() {
  const { state } = useAuth();
  const { id = "" } = useParams<{ id: string }>();

  const userId = state.user?.id ?? "";

  if (!id || !userId) {
    return (
      <ErrorState
        message="Reservation information is unavailable."
      />
    );
  }

  return (
    <div className="space-y-6">
      <Link
        to={ROUTES.DONOR.CLAIMS}
        className="text-small font-semibold text-brand hover:underline"
      >
        Back to incoming claims
      </Link>

      <ListingPageHeader
        title="Reservation details"
        description="Review the reservation and manage its pickup and collection."
      />

      <Card>
        <ClaimInformation
          key={`${userId}:${id}`}
          userId={userId}
          claimId={id}
        />
      </Card>
    </div>
  );
}
