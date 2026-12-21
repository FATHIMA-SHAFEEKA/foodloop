import { useRef, useState } from "react";

import { Button } from "../../../components/ui/Button";
import { normalizeApiError } from "../../../services/api-error";

import { useConfirmCollection } from "../hooks/useClaims";

import type {
  ClaimDetails,
  CollectionResult,
  PickupVerification,
} from "../types/claim.types";

import {
  formatDateTime,
  formatQuantity,
} from "../../listings/utils/listing-format";

interface CollectionConfirmationProps {
  userId: string;
  claim: ClaimDetails;
  verification: PickupVerification;
  authorized: boolean;
}

interface PendingCollection {
  key: string;
  createdAt: number;
}

const REQUEST_LIFETIME = 24 * 60 * 60 * 1000;

export function CollectionConfirmation({
  userId,
  claim,
  verification,
  authorized,
}: CollectionConfirmationProps) {
  const [acknowledged, setAcknowledged] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] =
    useState<CollectionResult | null>(null);

  const pending = useRef<PendingCollection | null>(null);
  const busy = useRef(false);

  const mutation = useConfirmCollection(userId);

  const locked = uncertain || mutation.isPending;

  async function handleConfirm() {
    if (busy.current || result || !userId) {
      return;
    }

    setError("");

    let request = pending.current;

    if (request) {
      if (
        Date.now() - request.createdAt >= REQUEST_LIFETIME
      ) {
        setError(
          "The recovery window has expired. Refresh the reservation and check its collection status.",
        );

        return;
      }
    } else {
      const now = Date.now();

      if (
        !acknowledged ||
        !authorized ||
        claim.status !== "RESERVED" ||
        claim.listing.status !== "ACTIVE" ||
        !claim.permissions.canVerifyPickup ||
        verification.claimId !== claim.id ||
        verification.quantity !== claim.quantity ||
        Date.parse(verification.verificationExpiresAt) <= now ||
        Date.parse(claim.listing.pickupDeadline) <= now
      ) {
        setError(
          "Valid pickup verification and handover confirmation are required.",
        );

        return;
      }

      request = {
        key: globalThis.crypto.randomUUID(),
        createdAt: now,
      };

      pending.current = request;
    }

    busy.current = true;

    try {
      const response = await mutation.mutateAsync({
        id: claim.id,
        key: request.key,
      });

      if (
        response.claimId !== claim.id ||
        response.collection.claimId !== claim.id ||
        response.collection.quantity !== claim.quantity ||
        response.listing.id !== claim.listingId ||
        response.status !== "COLLECTED"
      ) {
        setUncertain(true);

        setError(
          "The collection response could not be confirmed. Check the reservation or retry the same request.",
        );

        return;
      }

      pending.current = null;
      setUncertain(false);
      setResult(response);
    } catch (cause) {
      const failure = normalizeApiError(cause);

      const definitive =
        failure.kind === "validation" ||
        failure.kind === "authentication" ||
        failure.kind === "authorization" ||
        failure.kind === "not-found" ||
        failure.kind === "rate-limit";

      if (definitive && !uncertain) {
        pending.current = null;
        setError(failure.message);
      } else {
        setUncertain(true);

        setError(
          "Collection could not be confirmed. The request may have completed. Retry the same request or check the reservation status before taking further action.",
        );
      }
    } finally {
      busy.current = false;
      mutation.reset();
    }
  }

  if (result) {
    return (
      <section
        role="status"
        className="space-y-3 rounded-control border border-green-200 bg-green-50 p-4 text-green-900"
      >
        <h3 className="font-semibold">
          Collection completed
        </h3>

        <p>
          {formatQuantity(result.collection.quantity)} portions
          successfully collected.
        </p>

        <p className="text-caption">
          Collected at{" "}
          {formatDateTime(result.collection.collectedAt)}
        </p>

        <p className="break-all text-caption">
          Receipt reference: {result.collection.id}
        </p>

        {result.listing.status === "COMPLETED" && (
          <p className="font-semibold">
            All portions have been collected.
          </p>
        )}
      </section>
    );
  }

  return (
    <section className="space-y-4 border-t border-border pt-4">
      <h3 className="font-semibold">
        Confirm food collection
      </h3>

      <p className="text-small text-content-secondary">
        Confirm only after the receiver has collected all{" "}
        {formatQuantity(claim.quantity)} reserved portions.
      </p>

      {!authorized && !uncertain && (
        <p role="status" className="text-small text-content-secondary">
          Verification is no longer valid. Verify the pickup
          code again before confirming collection.
        </p>
      )}

      <label className="flex items-start gap-3 text-small">
        <input
          type="checkbox"
          checked={acknowledged}
          disabled={locked || !authorized}
          onChange={(event) =>
            setAcknowledged(event.target.checked)
          }
          className="mt-1 size-4 shrink-0 accent-brand"
        />

        <span>
          I confirm that the receiver has collected all
          reserved portions.
        </span>
      </label>

      {error && (
        <p role="alert" className="text-small text-error">
          {error}
        </p>
      )}

      <Button
        type="button"
        isLoading={mutation.isPending}
        disabled={
          mutation.isPending ||
          (!uncertain && (!acknowledged || !authorized))
        }
        onClick={() => void handleConfirm()}
      >
        {uncertain
          ? "Retry collection confirmation"
          : "Confirm collection"}
      </Button>

      <p className="text-caption text-content-secondary">
        Collection confirmation is final and updates the
        listing inventory.
      </p>
    </section>
  );
}
