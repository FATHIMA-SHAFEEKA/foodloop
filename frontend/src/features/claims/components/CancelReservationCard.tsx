import { useEffect, useRef, useState } from "react";

import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";

import { normalizeApiError } from "../../../services/api-error";

import { useCancelClaim } from "../hooks/useClaims";

import type { ClaimStatus } from "../types/claim.types";

interface CancelReservationCardProps {
  userId: string;
  claimId: string;
  status: ClaimStatus;
  permitted: boolean;
  pickupDeadline: string;
}

interface PendingCancellation {
  key: string;
  createdAt: number;
}

const RETRY_WINDOW = 24 * 60 * 60 * 1000;

export function CancelReservationCard({
  userId,
  claimId,
  status,
  permitted,
  pickupDeadline,
}: CancelReservationCardProps) {
  const [confirming, setConfirming] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());

  const request = useRef<PendingCancellation | null>(null);
  const busy = useRef(false);
  const cancelTrigger = useRef<HTMLButtonElement>(null);
  const decisionHeading = useRef<HTMLHeadingElement>(null);
  const restoreTriggerFocus = useRef(false);

  useEffect(() => {
    if (confirming) {
      decisionHeading.current?.focus();
    } else if (restoreTriggerFocus.current) {
      restoreTriggerFocus.current = false;
      cancelTrigger.current?.focus();
    }
  }, [confirming]);

  const mutation = useCancelClaim(userId);

  useEffect(() => {
    const timer = window.setInterval(
      () => setNow(Date.now()),
      1000,
    );

    return () => window.clearInterval(timer);
  }, []);

  const available =
    Boolean(userId && claimId) &&
    status === "RESERVED" &&
    permitted &&
    Date.parse(pickupDeadline) > now;

  async function cancelReservation() {
    if (busy.current || completed || !userId) {
      return;
    }

    setError("");

    let pending = request.current;

    if (pending) {
      if (Date.now() - pending.createdAt >= RETRY_WINDOW) {
        setError(
          "The retry window has expired. Refresh your reservation details before taking another action.",
        );

        return;
      }
    } else {
      if (
        !available ||
        Date.parse(pickupDeadline) <= Date.now()
      ) {
        setError("This reservation can no longer be cancelled.");
        return;
      }

      pending = {
        key: globalThis.crypto.randomUUID(),
        createdAt: Date.now(),
      };

      request.current = pending;
    }

    busy.current = true;

    try {
      await mutation.mutateAsync({
        id: claimId,
        key: pending.key,
      });

      request.current = null;

      setCompleted(true);
      setUncertain(false);
      setConfirming(false);
    } catch (cause) {
      const failure = normalizeApiError(cause);

      const definitive =
        failure.kind === "validation" ||
        failure.kind === "authentication" ||
        failure.kind === "authorization" ||
        failure.kind === "not-found" ||
        failure.kind === "rate-limit";

      if (definitive && !uncertain) {
        request.current = null;
        setError(failure.message);
      } else {
        setUncertain(true);

        setError(
          `${failure.message} The cancellation outcome could not be confirmed. Retry the same request or check the current reservation status.`,
        );
      }
    } finally {
      busy.current = false;
    }
  }

  if (completed || status === "CANCELLED") {
    return (
      <Card className="space-y-2 reservation-cancelled-panel">
        <h2 className="text-heading-2">
          Reservation cancelled
        </h2>

        <p role="status" className="text-small text-content-secondary">
          This reservation is no longer active.
        </p>
      </Card>
    );
  }

  if (!available && !uncertain && !mutation.isPending) {
    return null;
  }

  return (
    <Card className="space-y-4 reservation-manage-panel">
      <h2 className="text-heading-2">
        Manage reservation
      </h2>

      <p className="text-small text-content-secondary">
        If you cannot collect your food, cancel your reservation
        so the portions can become available to other receivers.
      </p>

      {!confirming ? (
        <Button
          variant="outline"
          className="reservation-danger-action"
          ref={cancelTrigger}
          onClick={() => setConfirming(true)}
        >
          Cancel reservation
        </Button>
      ) : (
        <section
          aria-labelledby="cancel-reservation-heading"
          className="space-y-4 reservation-cancel-confirm"
        >
          <h3
            id="cancel-reservation-heading"
            ref={decisionHeading}
            tabIndex={-1}
            className="font-semibold"
          >
            Cancel this reservation?
          </h3>

          <p className="text-small text-content-secondary">
            Your reservation will be released and your pickup code
            will become invalid. This action cannot be undone.
          </p>

          {error && (
            <p role="alert" className="text-small text-error">
              {error}
            </p>
          )}

          <div className="reservation-cancel-actions">
            {!uncertain && (
              <Button
                variant="outline"
                disabled={mutation.isPending}
                onClick={() => {
                  restoreTriggerFocus.current = true;
                  setConfirming(false);
                  setError("");
                }}
              >
                Keep reservation
              </Button>
            )}
            <Button
              variant="danger"
              isLoading={mutation.isPending}
              disabled={
                mutation.isPending ||
                (!available && !uncertain)
              }
              onClick={() => void cancelReservation()}
            >
              {uncertain
                ? "Retry same cancellation"
                : "Confirm cancellation"}
            </Button>

          </div>
        </section>
      )}
    </Card>
  );
}
