import { useParams } from "react-router-dom";

import { ROUTES } from "../../app/route-paths";
import { useAuth } from "../../features/auth/hooks/useAuth";

import { ClaimInformation } from "../../features/claims/components/DonorClaimDetails";

import { DonorWorkflowHeader } from "../../features/listings/components/DonorWorkflowHeader";

import { ErrorState } from "../../components/feedback/ErrorState";
import "../../styles/donor-workflows.css";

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
    <div className="donor-workflow donor-workflow-handover-page">
      <DonorWorkflowHeader
        title="Reservation details"
        description="Review the reservation and manage its pickup and collection."
        back={{ to: ROUTES.DONOR.CLAIMS, label: "Back to incoming claims" }}
      />

      <ClaimInformation
        key={`${userId}:${id}`}
        userId={userId}
        claimId={id}
        summaryTitle="Handover overview"
      />
    </div>
  );
}
