import {
  DonorDashboardContent,
  DonorDashboardSkeleton,
} from "../../features/listings/components/DonorDashboardContent";
import { useAuth } from "../../features/auth/hooks/useAuth";
import { useDonorDashboard } from "../../features/listings/hooks/useListings";
import { ErrorState } from "../../components/feedback/ErrorState";
import { normalizeApiError } from "../../services/api-error";

import "../../styles/donor-dashboard.css";

export function DonorDashboardPage() {
  const { state } = useAuth();
  const query = useDonorDashboard(state.user?.id ?? "");

  if (query.isPending) {
    return <DonorDashboardSkeleton />;
  }

  if (!query.data) {
    return (
      <ErrorState
        title="Unable to load your dashboard"
        message={normalizeApiError(query.error).message}
        onRetry={() => void query.refetch()}
      />
    );
  }

  return (
    <DonorDashboardContent
      dashboard={query.data}
      refreshFailed={query.isError}
      isRefreshing={query.isFetching}
      onRefresh={() => void query.refetch()}
    />
  );
}
