import { ArrowRight, CalendarBlank, MapPin, PencilSimple } from "@phosphor-icons/react";
import { Link } from "react-router-dom";
import { ROUTES } from "../../../app/route-paths";
import type { OwnedListing } from "../types/listing.types";
import { canModifyListing, formatDateTime } from "../utils/listing-format";
import { ListingInventory } from "./ListingInventory";
import { ListingStatusBadge } from "./ListingStatusBadge";

export function DonorListingCard({ listing }: { listing: OwnedListing }) {
  const detailsPath = `${ROUTES.DONOR.LISTINGS}/${encodeURIComponent(listing.id)}`;

  return (
    <article className="donor-workflow-panel donor-owned-listing" aria-label={listing.title}>
      <div className="donor-owned-heading">
        <div>
          <h2 id={`owned-title-${listing.id}`}>{listing.title}</h2>
          <p>{listing.category.name}</p>
        </div>
        <ListingStatusBadge status={listing.status} />
      </div>
      <div className="donor-owned-meta">
        <p><MapPin size={18} aria-hidden="true" />{listing.publicLocation}</p>
        <p><CalendarBlank size={18} aria-hidden="true" />
          <span>Pickup deadline: <time dateTime={listing.pickupDeadline}>{formatDateTime(listing.pickupDeadline)}</time></span>
        </p>
      </div>
      <ListingInventory listing={listing} variant="visual" />
      <div className="donor-owned-actions">
        {canModifyListing(listing) && (
          <Link to={`${detailsPath}/edit`} className="donor-workflow-button donor-workflow-button-secondary" aria-describedby={`owned-title-${listing.id}`}>
            <PencilSimple size={18} aria-hidden="true" /> Edit listing
          </Link>
        )}
        <Link to={detailsPath} className="donor-workflow-button donor-workflow-button-primary" aria-describedby={`owned-title-${listing.id}`}>
          View details <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
