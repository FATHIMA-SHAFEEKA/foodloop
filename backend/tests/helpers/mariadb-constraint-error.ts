const expectedConstraints = new Map<string, string>([
  ["chk_listing_positive_quantity", "food_listings"],
  ["chk_listing_inventory_balance", "food_listings"],
  ["chk_listing_terminal_inventory", "food_listings"],
  ["chk_listing_completed_inventory", "food_listings"],
  ["chk_listing_active_inventory", "food_listings"],
  ["chk_listing_coordinates", "food_listings"],
  ["chk_listing_pickup_deadline", "food_listings"],
  ["chk_claim_positive_quantity", "claims"],
  ["chk_collection_positive_quantity", "collections"],
]);

export function isMariaDbCheckConstraintError(
  error: unknown,
): boolean {
  if (
    !(error instanceof Error) ||
    error.name !== "PrismaClientKnownRequestError"
  ) {
    return false;
  }

  const match = error.message.match(
    /Database error\.\s*Code:\s*\x604025\x60\.\s*Message:\s*\x60CONSTRAINT\s+\x60([a-z0-9_]+)\x60\s+failed for\s+\x60foodloop_test\x60\.\x60([a-z0-9_]+)\x60/,
  );

  if (!match) {
    return false;
  }

  const constraint = match[1];
  const table = match[2];

  if (!constraint || !table) {
    return false;
  }

  return expectedConstraints.get(constraint) === table;
}
