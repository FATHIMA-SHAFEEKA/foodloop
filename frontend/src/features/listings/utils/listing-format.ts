import type {
  DietaryType,
  ListingStatus,
} from "../types/listing.types";

export const dietaryLabels: Record<DietaryType, string> = {
  VEGETARIAN: "Vegetarian",
  NON_VEGETARIAN: "Non-vegetarian",
  VEGAN: "Vegan",
  OTHER: "Other",
  UNKNOWN: "Not specified",
};

export const statusLabels: Record<ListingStatus, string> = {
  ACTIVE: "Active",
  COMPLETED: "Completed",
  EXPIRED: "Expired",
  CANCELLED: "Cancelled",
};

export function formatDateTime(value: string | null) {
  if (!value) return "Not specified";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unavailable";
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function formatQuantity(value: number) {
  return new Intl.NumberFormat().format(value);
}

export function canModifyListing(listing: {
  status: ListingStatus;
  pickupDeadline: string;
}) {
  return (
    listing.status === "ACTIVE" &&
    Date.parse(listing.pickupDeadline) > Date.now()
  );
}

export function isQuantityOnly(listing: {
  reservedQuantity: number;
  collectedQuantity: number;
}) {
  return (
    listing.reservedQuantity > 0 ||
    listing.collectedQuantity > 0
  );
}

export function toLocalDateTime(value: string | null) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const local = new Date(
    date.getTime() - date.getTimezoneOffset() * 60_000,
  );

  return local.toISOString().slice(0, 16);
}

export function toIsoDateTime(value: string) {
  return new Date(value).toISOString();
}
