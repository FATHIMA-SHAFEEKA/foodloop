type ListingSummarySource = {
  id: string;
  title: string;
  dietaryType: string;
  availableQuantity: number;
  publicLocation: string;
  pickupDeadline: Date;
  category: {
    id: string;
    name: string;
  };
  donor: {
    profile: {
      displayName: string;
      organizationName: string | null;
    } | null;
  };
};

export function toListingSummary<
  T extends ListingSummarySource,
>(listing: T) {
  return {
    id: listing.id,
    title: listing.title,
    donorName:
      listing.donor.profile?.organizationName ||
      listing.donor.profile?.displayName ||
      "Food donor",
    category: listing.category.name,
    categoryId: listing.category.id,
    dietaryType: listing.dietaryType,
    availableQuantity: listing.availableQuantity,
    publicLocation: listing.publicLocation,
    pickupDeadline: listing.pickupDeadline,
    availabilityStatus: "AVAILABLE" as const,
  };
}
