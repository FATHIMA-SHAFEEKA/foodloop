import { useState } from "react";
import { MagnifyingGlass, MapPin, Faders, X } from "@phosphor-icons/react";
import "../../styles/receiver-discovery.css";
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
  "receiver-control";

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
    <div className="receiver-workspace">
      <ListingPageHeader
        title="Browse food"
        description="Find available surplus food that matches your needs."
      />

      <Card className="receiver-search-panel">
        <div>
          <h2 className="receiver-search-heading"><MagnifyingGlass size={22} aria-hidden="true" />Find food near you</h2>
          <p className="mt-1 text-small text-content-secondary">
            Search by food name or pickup area.
          </p>
        </div>

        <form
          onSubmit={submitSearch}
          role="search"
          aria-label="Search available food"
          className="receiver-search-grid"
        >
          <label className="block min-w-0 text-small font-medium">
            Search food
            <span className="receiver-search-field">
              <MagnifyingGlass size={19} aria-hidden="true" />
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
            </span>
          </label>

          <label className="block min-w-0 text-small font-medium">
            Pickup location
            <span className="receiver-search-field">
              <MapPin size={19} aria-hidden="true" />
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
            </span>
          </label>

          <Button type="submit">
            <MagnifyingGlass size={18} aria-hidden="true" /> Search
          </Button>
        </form>

        <div className="border-t border-border pt-4">
          <h2 className="receiver-search-heading mb-3">
            <Faders size={20} aria-hidden="true" /> Filter and sort
          </h2>

          <div className="receiver-filter-grid">
            <label className="block min-w-0 text-small font-medium">
              Food category

              <select
                aria-label="Food category"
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
                aria-label="Dietary preference"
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
                aria-label="Sort by"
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
              <X size={16} aria-hidden="true" /> Clear all filters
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
              <span className="receiver-filter-token">
                Food: {search}
              </span>
            )}

            {location && (
              <span className="receiver-filter-token">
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
          <div className="receiver-section-heading">
            <p role="status" className="receiver-result-count">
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
            <div className="receiver-food-grid">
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
