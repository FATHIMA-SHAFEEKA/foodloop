import type { z } from "zod";
import type * as schemas from "../schemas/listing-response.schemas";

export type Category = z.infer<typeof schemas.categorySchema>;
export type DietaryType = z.infer<typeof schemas.dietaryTypeSchema>;
export type ListingStatus = z.infer<typeof schemas.listingStatusSchema>;
export type ListingSummary = z.infer<typeof schemas.listingSummarySchema>;
export type PublicListing = z.infer<typeof schemas.publicListingSchema>;
export type OwnedListing = z.infer<typeof schemas.ownedListingSchema>;
export type PublishedListing = z.infer<typeof schemas.publishedListingSchema>;
export type AssociatedClaim = z.infer<typeof schemas.associatedClaimSchema>;
export type DonorDashboard = z.infer<typeof schemas.donorDashboardSchema>;
export type ReceiverDashboard = z.infer<typeof schemas.receiverDashboardSchema>;

export interface PaginationQuery {
  page?: number;
  limit?: number;
}

export interface DiscoveryQuery extends PaginationQuery {
  categoryId?: string;
  search?: string;
  location?: string;
  dietaryType?: DietaryType;
  sort?: "newest" | "deadline" | "quantity";
}

export interface OwnedListingQuery extends PaginationQuery {
  status?: ListingStatus;
}
