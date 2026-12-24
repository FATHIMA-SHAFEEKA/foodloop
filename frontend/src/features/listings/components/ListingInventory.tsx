import { formatQuantity } from "../utils/listing-format";

interface Inventory {
  totalQuantity: number;
  availableQuantity: number;
  reservedQuantity: number;
  collectedQuantity: number;
  unavailableQuantity: number;
}

export function ListingInventory({
  listing,
  variant = "default",
}: {
  listing: Inventory;
  variant?: "default" | "visual";
}) {
  if (variant === "visual") {
    const quantities = [
      { label: "Available", value: listing.availableQuantity, tone: "available" },
      { label: "Reserved", value: listing.reservedQuantity, tone: "reserved" },
      { label: "Collected", value: listing.collectedQuantity, tone: "collected" },
      { label: "Unavailable", value: listing.unavailableQuantity, tone: "unavailable" },
    ] as const;

    return (
      <section aria-label="Inventory breakdown" className="donor-workflow-inventory">
        <div className="donor-inventory-total">
          <span>Total portions</span>
          <strong className="numeric">{formatQuantity(listing.totalQuantity)}</strong>
        </div>
        <div className="donor-workflow-inventory-bar" aria-hidden="true">
          {quantities.filter((item) => item.value > 0).map((item) => (
            <span
              key={item.tone}
              className={`donor-workflow-tone-${item.tone}`}
              style={{ flexGrow: item.value, flexBasis: 0 }}
            />
          ))}
        </div>
        <dl className="donor-workflow-inventory-counts">
          {quantities.map((item) => (
            <div key={item.tone}>
              <dt><span className={`donor-workflow-dot donor-workflow-tone-${item.tone}`} aria-hidden="true" />{item.label}</dt>
              <dd className="numeric">{formatQuantity(item.value)}</dd>
            </div>
          ))}
        </dl>
      </section>
    );
  }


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
