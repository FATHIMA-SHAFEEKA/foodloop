import { ArrowRight, Clock, MapPin, Package } from "@phosphor-icons/react";
import { Link } from "react-router-dom";
import { ListingGallery } from "../../images/ListingGallery";
import { useCurrentTime } from "../hooks/useCurrentTime";
import { ROUTES } from "../../../app/route-paths";
import type { ListingSummary } from "../types/listing.types";
import { dietaryLabels, formatDateTime, formatQuantity } from "../utils/listing-format";

import "../../../styles/receiver-discovery.css";

export function FoodDiscoveryCard({
  listing,
  headingLevel = 2,
}: {
  listing: ListingSummary;
  headingLevel?: 2 | 3;
}) {
  const now = useCurrentTime();
  const remaining = Date.parse(listing.pickupDeadline) - now;
  const available = listing.availableQuantity > 0 && remaining > 0;
  const Heading = headingLevel === 3 ? "h3" : "h2";

  return (
    <article className="receiver-food-card" aria-label={listing.title}>
      {available && (
        <div className="receiver-food-cover">
          <ListingGallery listingId={listing.id} coverOnly />
        </div>
      )}
      <div className="receiver-food-content">
        <div className="receiver-food-tags">
          <span className="receiver-category">{listing.category}</span>
          <span className="receiver-dietary">{dietaryLabels[listing.dietaryType]}</span>
        </div>

        <div>
          <Heading className="receiver-food-title">{listing.title}</Heading>
          <p className="receiver-food-donor">By {listing.donorName}</p>
        </div>

        <div className="receiver-food-quantity">
          <Package size={22} aria-hidden="true" />
          <div>
            <strong className="numeric">{formatQuantity(available ? listing.availableQuantity : 0)}</strong>
            <span>Portions available</span>
          </div>
        </div>

        <dl className="receiver-food-meta">
          <div>
            <MapPin size={19} aria-hidden="true" />
            <div><dt>Pickup area</dt><dd>{listing.publicLocation}</dd></div>
          </div>
          <div>
            <Clock size={19} aria-hidden="true" />
            <div><dt>Pickup deadline</dt><dd>{formatDateTime(listing.pickupDeadline)}</dd></div>
          </div>
        </dl>

        {!available ? (
          <p className="receiver-urgency">This listing may no longer be available.</p>
        ) : remaining <= 3_600_000 ? (
          <p className="receiver-urgency">Pickup due within an hour</p>
        ) : null}

        <Link className="receiver-food-action" to={`${ROUTES.RECEIVER.BROWSE}/${encodeURIComponent(listing.id)}`}>
          View food details <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
