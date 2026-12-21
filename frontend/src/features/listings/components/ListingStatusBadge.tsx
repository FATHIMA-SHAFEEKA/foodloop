import type { ListingStatus } from "../types/listing.types";
import { statusLabels } from "../utils/listing-format";

const styles: Record<ListingStatus, string> = {
  ACTIVE: "bg-blue-50 text-blue-700",
  COMPLETED: "bg-green-50 text-green-700",
  EXPIRED: "bg-amber-50 text-amber-800",
  CANCELLED: "bg-red-50 text-red-700",
};

export function ListingStatusBadge({
  status,
}: {
  status: ListingStatus;
}) {
  return (
    <span className={`inline-flex rounded-pill px-3 py-1 text-caption font-semibold ${styles[status]}`}>
      {statusLabels[status]}
    </span>
  );
}
