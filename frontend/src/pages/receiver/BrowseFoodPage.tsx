import { useState } from "react";
import type { FormEvent } from "react";
import { useAuth } from "../../features/auth/hooks/useAuth";
import {
  useBrowseListings,
  useCategories,
} from "../../features/listings/hooks/useListings";
import type {
  DiscoveryQuery,
  DietaryType,
} from "../../features/listings/types/listing.types";
import { dietaryLabels } from "../../features/listings/utils/listing-format";
import { ListingPageHeader } from "../../features/listings/components/ListingPageHeader";
import { FoodDiscoveryCard } from "../../features/listings/components/FoodDiscoveryCard";
import { ListingPagination } from "../../features/listings/components/ListingPagination";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { LoadingState } from "../../components/feedback/LoadingState";
import { ErrorState } from "../../components/feedback/ErrorState";
import { EmptyState } from "../../components/feedback/EmptyState";
import { normalizeApiError } from "../../services/api-error";

type DiscoverySort = NonNullable<DiscoveryQuery["sort"]>;

const dietaryOptions = Object.entries(dietaryLabels) as [
  DietaryType,
  string,
][];

const controlClass =
  "mt-1 min-h-11 w-full rounded-control border border-border-strong bg-background px-3";

export function BrowseFoodPage() {
  const { state } = useAuth();
  const userId = state.user?.id ?? "";

  const [page, setPage] = useState(1);

  const [keywordInput, setKeywordInput] = useState("");
  const [locationInput, setLocationInput] = useState("");

  const [search, setSearch] = useState("");
  const [location, setLocation] = useState("");

  const [categoryId, setCategoryId] = useState("");
  const [dietaryType, setDietaryType] = useState<DietaryType | "">("");
  const [sort, setSort] = useState<DiscoverySort>("newest");

  const categories = useCategories(userId);

  const query: DiscoveryQuery = {
    page,
    limit: 12,
    sort,
    ...(search ? { search } : {}),
    ...(location ? { location } : {}),
    ...(categoryId ? { categoryId } : {}),
    ...(dietaryType ? { dietaryType } : {}),
  };

  const listings = useBrowseListings(userId, query);

  const hasFilters = Boolean(
    search || location || categoryId || dietaryType
  );

  const hasChanges = Boolean(
    hasFilters ||
    keywordInput ||
    locationInput ||
    sort !== "newest"
  );

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSearch(keywordInput.trim());
    setLocation(locationInput.trim());
    setPage(1);
  }

  function clearFilters() {
    setKeywordInput("");
    setLocationInput("");
    setSearch("");
    setLocation("");
    setCategoryId("");
    setDietaryType("");
    setSort("newest");
    setPage(1);
  }

  return (
    <div className="space-y-6">
      <ListingPageHeader
        title="Browse food"
        description="Find available surplus food that matches your needs."
      />

      <Card className="space-y-5">
        <div>
          <h2 className="text-heading-3">Find food near you</h2>
          <p className="mt-1 text-small text-content-secondary">
            Search by food name or pickup area.
          </p>
        </div>

        <form
          onSubmit={submitSearch}
          role="search"
          aria-label="Search available food"
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] lg:items-end"
        >
          <label className="block min-w-0 text-small font-medium">
            Search food
            <input
              type="search"
              value={keywordInput}
              maxLength={150}
              placeholder="e.g. Rice, bread, vegetables"
              onChange={(event) =>
                setKeywordInput(event.target.value)
              }
              className={controlClass}
            />
          </label>

          <label className="block min-w-0 text-small font-medium">
            Pickup location
            <input
              type="search"
              value={locationInput}
              maxLength={150}
              placeholder="e.g. Colombo"
              onChange={(event) =>
                setLocationInput(event.target.value)
              }
              className={controlClass}
            />
          </label>

          <Button type="submit">
            Search
          </Button>
        </form>

        <div className="border-t border-border pt-4">
          <h2 className="mb-3 text-heading-3">
            Filter and sort
          </h2>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block min-w-0 text-small font-medium">
              Food category

              <select
                value={categoryId}
                disabled={categories.isPending || categories.isError}
                onChange={(event) => {
                  setCategoryId(event.target.value);
                  setPage(1);
                }}
                className={controlClass}
              >
                <option value="">All categories</option>

                {categories.data?.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block min-w-0 text-small font-medium">
              Dietary preference

              <select
                value={dietaryType}
                onChange={(event) => {
                  setDietaryType(
                    event.target.value as DietaryType | ""
                  );
                  setPage(1);
                }}
                className={controlClass}
              >
                <option value="">All dietary types</option>

                {dietaryOptions.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block min-w-0 text-small font-medium">
              Sort by

              <select
                value={sort}
                onChange={(event) => {
                  setSort(event.target.value as DiscoverySort);
                  setPage(1);
                }}
                className={controlClass}
              >
                <option value="newest">Newest first</option>
                <option value="deadline">Earliest pickup deadline</option>
                <option value="quantity">Most available portions</option>
              </select>
            </label>
          </div>

          {categories.isError && (
            <div className="mt-3">
              <ErrorState
                message={normalizeApiError(categories.error).message}
                onRetry={() => void categories.refetch()}
              />
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button
              variant="outline"
              disabled={!hasChanges}
              onClick={clearFilters}
            >
              Clear all filters
            </Button>

            {hasFilters && (
              <span className="text-small text-content-secondary">
                Filters applied
              </span>
            )}
          </div>
        </div>

        {(search || location) && (
          <div className="flex flex-wrap gap-2">
            {search && (
              <span className="rounded-pill bg-brand-light px-3 py-1 text-small text-brand">
                Food: {search}
              </span>
            )}

            {location && (
              <span className="rounded-pill bg-brand-light px-3 py-1 text-small text-brand">
                Location: {location}
              </span>
            )}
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p role="status" className="text-small text-content-secondary">
              {listings.data.meta.total}{" "}
              {listings.data.meta.total === 1
                ? "listing found"
                : "listings found"}
            </p>

            {listings.isFetching && (
              <span className="text-caption text-content-secondary">
                Updating results...
              </span>
            )}
          </div>

          {listings.data.data.length === 0 ? (
            <Card>
              <EmptyState
                title="No food listings found"
                description={
                  page > 1
                    ? "Availability has changed. Return to the first page."
                    : hasFilters
                      ? "Try a different search or adjust your filters."
                      : "New surplus food listings will appear here."
                }
                action={
                  page > 1 ? (
                    <Button onClick={() => setPage(1)}>
                      Return to first page
                    </Button>
                  ) : hasFilters ? (
                    <Button onClick={clearFilters}>
                      Show all available food
                    </Button>
                  ) : undefined
                }
              />
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {listings.data.data.map((listing) => (
                <FoodDiscoveryCard
                  key={listing.id}
                  listing={listing}
                />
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
