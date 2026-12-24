import { useState } from "react";
import { Package, Plus } from "@phosphor-icons/react";
import { Link } from "react-router-dom";
import { ROUTES } from "../../app/route-paths";
import { useAuth } from "../../features/auth/hooks/useAuth";
import { useOwnedListings } from "../../features/listings/hooks/useListings";
import type { ListingStatus } from "../../features/listings/types/listing.types";
import { DonorWorkflowHeader } from "../../features/listings/components/DonorWorkflowHeader";
import { DonorListingCard } from "../../features/listings/components/DonorListingCard";
import { ListingPagination } from "../../features/listings/components/ListingPagination";
import { LoadingState } from "../../components/feedback/LoadingState";
import { ErrorState } from "../../components/feedback/ErrorState";
import { normalizeApiError } from "../../services/api-error";
import "../../styles/donor-workflows.css";

export function DonorListingsPage() {
  const { state } = useAuth();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<ListingStatus | "">("");
  const query = useOwnedListings(state.user?.id ?? "", {
    page, limit: 10, ...(status ? { status } : {}),
  });

  return (
    <div className="donor-workflow">
      <DonorWorkflowHeader
        title="My listings"
        description="Manage your published food and track inventory."
        action={<Link to={ROUTES.DONOR.CREATE_LISTING} className="donor-workflow-button donor-workflow-button-primary">
          <Plus size={20} aria-hidden="true" /> Publish food
        </Link>}
      />

      <div className="donor-workflow-panel donor-filter">
        <div className="donor-filter-field">
          <label htmlFor="listing-status">Listing status</label>
          <select id="listing-status" value={status}
            onChange={(event) => {
              setStatus(event.target.value as ListingStatus | "");
              setPage(1);
            }}
            className="donor-workflow-control">
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="COMPLETED">Completed</option>
            <option value="EXPIRED">Expired</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>
        {query.data && <p className="donor-filter-count">
          {query.data.meta.total} {query.data.meta.total === 1 ? "listing" : "listings"}
        </p>}
      </div>

      {query.isPending ? <LoadingState /> : query.isError ? (
        <ErrorState message={normalizeApiError(query.error).message}
          onRetry={() => void query.refetch()} />
      ) : (
        <>
          {query.data.data.length === 0 ? (
            <section className="donor-workflow-panel donor-workflow-empty">
              <span className="donor-workflow-icon"><Package size={28} aria-hidden="true" /></span>
              <div>
                <h2>No listings found</h2>
                <p>{status ? "No listings match the selected status." : "Publish food to make it available for collection."}</p>
                {status ? (
                  <button type="button" className="donor-workflow-button donor-workflow-button-secondary"
                    onClick={() => { setStatus(""); setPage(1); }}>Clear status filter</button>
                ) : (
                  <Link to={ROUTES.DONOR.CREATE_LISTING} className="donor-workflow-button donor-workflow-button-primary">Publish your first listing</Link>
                )}
              </div>
            </section>
          ) : (
            <div className="donor-owned-grid">
              {query.data.data.map((listing) => <DonorListingCard key={listing.id} listing={listing} />)}
            </div>
          )}
          <ListingPagination page={page}
            totalPages={query.data.meta.totalPages} onChange={setPage} />
        </>
      )}
    </div>
  );
}
