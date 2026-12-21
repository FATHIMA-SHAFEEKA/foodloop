import { useState } from "react";
import { useAuth } from "../../features/auth/hooks/useAuth";
import {
  useBrowseListings,
  useCategories,
} from "../../features/listings/hooks/useListings";
import { ListingPageHeader } from "../../features/listings/components/ListingPageHeader";
import { FoodDiscoveryCard } from "../../features/listings/components/FoodDiscoveryCard";
import { ListingPagination } from "../../features/listings/components/ListingPagination";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { LoadingState } from "../../components/feedback/LoadingState";
import { ErrorState } from "../../components/feedback/ErrorState";
import { EmptyState } from "../../components/feedback/EmptyState";
import { normalizeApiError } from "../../services/api-error";

export function BrowseFoodPage() {
  const { state } = useAuth();
  const userId = state.user?.id ?? "";

  const [page, setPage] = useState(1);
  const [categoryId, setCategoryId] = useState("");

  const categories = useCategories(userId);

  const listings = useBrowseListings(userId, {
    page,
    limit: 12,
    ...(categoryId ? { categoryId } : {}),
  });

  function changeCategory(value: string) {
    setCategoryId(value);
    setPage(1);
  }

  return (
    <div className="space-y-6">
      <ListingPageHeader
        title="Browse food"
        description="Discover available surplus food and pickup information."
      />

      <Card className="space-y-3">
        <h2 className="text-heading-3">Filter food</h2>

        {categories.isPending ? (
          <LoadingState message="Loading categories..." />
        ) : categories.isError ? (
          <ErrorState
            message={normalizeApiError(categories.error).message}
            onRetry={() => void categories.refetch()}
          />
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="block flex-1 text-small font-medium">
              Food category
              <select
                value={categoryId}
                onChange={(event) => changeCategory(event.target.value)}
                className="mt-1 min-h-11 w-full rounded-control border border-border-strong bg-background px-3"
              >
                <option value="">All categories</option>
                {categories.data.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>

            <Button
              variant="outline"
              disabled={!categoryId}
              onClick={() => changeCategory("")}
            >
              Clear filter
            </Button>
          </div>
        )}
      </Card>

      {listings.isPending ? (
        <LoadingState message="Finding available food..." />
      ) : listings.isError ? (
        <ErrorState
          message={normalizeApiError(listings.error).message}
          onRetry={() => void listings.refetch()}
        />
      ) : (
        <>
          <p role="status" className="text-small text-content-secondary">
            {listings.data.meta.total} listings found
          </p>

          {listings.data.data.length === 0 ? (
            <Card>
              <EmptyState
                title="No food listings found"
                description={
                  categoryId
                    ? "Try another category or clear your filter."
                    : "New surplus food listings will appear here."
                }
                action={
                  categoryId ? (
                    <Button onClick={() => changeCategory("")}>
                      Show all categories
                    </Button>
                  ) : undefined
                }
              />
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {listings.data.data.map((listing) => (
                <FoodDiscoveryCard key={listing.id} listing={listing} />
              ))}
            </div>
          )}

          <ListingPagination
            page={page}
            totalPages={listings.data.meta.totalPages}
            onChange={setPage}
          />
        </>
      )}
    </div>
  );
}
