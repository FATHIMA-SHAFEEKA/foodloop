import { LockKey, MapPin } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";

import { normalizeApiError } from "../../../services/api-error";

import { usePickupInformation } from "../hooks/useClaims";

import {
  formatDateTime,
  formatQuantity,
} from "../../listings/utils/listing-format";

interface PickupInformationCardProps {
  userId: string;
  claimId: string;
  permitted: boolean;
  pickupDeadline: string;
}

function PrivatePickupDetails({
  userId,
  claimId,
  now,
}: {
  userId: string;
  claimId: string;
  now: number;
}) {
  const query = usePickupInformation(userId, claimId, true);

  if (query.isFetching || query.isPending) {
    return (
      <p role="status" className="text-small text-content-secondary">
        Loading private pickup information...
      </p>
    );
  }

  if (query.isError) {
    return (
      <div className="space-y-3">
        <p role="alert" className="text-small text-error">
          {normalizeApiError(query.error).message}
        </p>

        <Button
          variant="outline"
          onClick={() => void query.refetch()}
        >
          Try again
        </Button>
      </div>
    );
  }

  const pickup = query.data;

  const expiresAt = Math.min(
    Date.parse(pickup.codeExpiresAt),
    Date.parse(pickup.pickupDeadline),
  );

  if (
    pickup.claimId !== claimId ||
    !Number.isFinite(expiresAt) ||
    expiresAt <= now
  ) {
    return (
      <p role="status" className="text-small text-content-secondary">
        Pickup information is no longer available.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <div className="reservation-pickup-code">
        <p className="font-semibold text-brand">
          Your private pickup code
        </p>

        <div
          className="reservation-code-digits"
          aria-label={`Pickup code ${pickup.pickupCode.split("").join(" ")}`}
        >
          {pickup.pickupCode.split("").map((digit, index) => (
            <span
              key={index}
              aria-hidden="true"
              className="numeric reservation-code-digit"
            >
              {digit}
            </span>
          ))}
        </div>

        <p className="text-small text-content-secondary">
          Show this code only to the donor when collecting your food.
        </p>

        <p className="text-caption text-content-secondary">
          Valid until {formatDateTime(pickup.codeExpiresAt)}
        </p>
      </div>

      <dl className="reservation-private-fields">
        <div>
          <dt className="font-semibold flex items-center gap-2"><MapPin size={18} aria-hidden="true" /> Pickup address</dt>

          <dd className="mt-1 whitespace-pre-wrap break-words text-content-secondary">
            {pickup.pickupAddress}
          </dd>
        </div>

        <div>
          <dt className="font-semibold">Reserved portions</dt>

          <dd className="numeric mt-1">
            {formatQuantity(pickup.quantity)}
          </dd>
        </div>

        <div>
          <dt className="font-semibold">Pickup deadline</dt>

          <dd className="mt-1">
            {formatDateTime(pickup.pickupDeadline)}
          </dd>
        </div>

        <div>
          <dt className="font-semibold">Collection instructions</dt>

          <dd className="mt-1 whitespace-pre-wrap break-words text-content-secondary">
            {pickup.pickupInstructions ||
              "No additional collection instructions provided."}
          </dd>
        </div>
      </dl>
    </div>
  );
}

export function PickupInformationCard({
  userId,
  claimId,
  permitted,
  pickupDeadline,
}: PickupInformationCardProps) {
  const [revealed, setRevealed] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(
      () => setNow(Date.now()),
      1000,
    );

    return () => window.clearInterval(timer);
  }, []);

  const available =
    Boolean(userId && claimId) &&
    permitted &&
    Date.parse(pickupDeadline) > now;

  return (
    <Card className="space-y-4 reservation-pickup-panel">
      <div className="reservation-panel-heading">
        <span className="receiver-icon"><LockKey size={23} aria-hidden="true" /></span>
        <div>
          <h2 className="text-heading-2">Pickup information</h2>
          <p className="text-small text-content-secondary">For your collection</p>
        </div>
      </div>

      {!available ? (
        <p role="status" className="text-small text-content-secondary">
          Private pickup information is no longer available.
        </p>
      ) : (
        <>
          <p className="text-small text-content-secondary">
            Your pickup address and verification code are private.
          </p>

          <Button
            variant={revealed ? "outline" : "primary"}
            fullWidth
            aria-expanded={revealed}
            onClick={() => setRevealed((current) => !current)}
          >
            {revealed
              ? "Hide pickup information"
              : "Show pickup information"}
          </Button>

          {revealed && (
            <PrivatePickupDetails
              userId={userId}
              claimId={claimId}
              now={now}
            />
          )}
        </>
      )}
    </Card>
  );
}
