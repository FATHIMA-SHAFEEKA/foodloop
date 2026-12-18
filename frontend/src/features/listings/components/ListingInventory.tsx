import { formatQuantity } from "../utils/listing-format";

interface Inventory {
  totalQuantity: number;
  availableQuantity: number;
  reservedQuantity: number;
  collectedQuantity: number;
  unavailableQuantity: number;
}

export function ListingInventory({ listing }: { listing: Inventory }) {
  const items = [
    ["Total", listing.totalQuantity],
    ["Available", listing.availableQuantity],
    ["Reserved", listing.reservedQuantity],
    ["Collected", listing.collectedQuantity],
    ["Unavailable", listing.unavailableQuantity],
  ] as const;

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
      {items.map(([label, value]) => (
        <div key={label} className="rounded-control bg-surface p-3">
          <p className="text-caption text-content-secondary">{label}</p>
          <p className="numeric mt-1 text-number-sm font-bold">
            {formatQuantity(value)}
          </p>
        </div>
      ))}
    </div>
  );
}
