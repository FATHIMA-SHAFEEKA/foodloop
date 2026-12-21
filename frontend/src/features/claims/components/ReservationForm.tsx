import { useRef, useState } from "react";
import type { FormEvent } from "react";

import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { normalizeApiError } from "../../../services/api-error";

import { useCreateClaim } from "../hooks/useClaims";

import type {
  CreateClaimRequest,
} from "../schemas/claim-input.schemas";

import type {
  CreatedClaim,
} from "../types/claim.types";

import type {
  PublicListing,
} from "../../listings/types/listing.types";

import {
  formatDateTime,
  formatQuantity,
} from "../../listings/utils/listing-format";

interface ReservationFormProps {
  userId: string;
  listing: PublicListing;
  available: boolean;
  onReserved: (claim: CreatedClaim) => void;
}

interface PendingRequest {
  key: string;
  input: CreateClaimRequest;
  createdAt: number;
}

const REQUEST_LIFETIME = 24 * 60 * 60 * 1000;

export function ReservationForm({
  userId,
  listing,
  available,
  onReserved,
}: ReservationFormProps) {
  const [quantity, setQuantity] = useState("1");
  const [acknowledged, setAcknowledged] = useState(false);
  const [error, setError] = useState("");
  const [uncertain, setUncertain] = useState(false);

  const pending = useRef<PendingRequest | null>(null);
  const busy = useRef(false);

  const mutation = useCreateClaim(userId);

  const amount = Number(quantity);

  const validQuantity =
    Number.isSafeInteger(amount) &&
    amount >= 1 &&
    amount <= listing.availableQuantity &&
    amount <= 2147483647;

  const locked = mutation.isPending || uncertain;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (busy.current || !userId) {
      return;
    }

    setError("");

    let request = pending.current;

    if (request) {
      if (Date.now() - request.createdAt >= REQUEST_LIFETIME) {
        setError(
          "The retry window has expired. Check your reservations before making another request.",
        );
        return;
      }
    } else {
      if (!available ||
          Date.parse(listing.pickupDeadline) <= Date.now()) {
        setError("This food is no longer available.");
        return;
      }

      if (!validQuantity) {
        setError("Enter a valid number of available portions.");
        return;
      }

      if (!acknowledged) {
        setError("Please review and acknowledge the food information.");
        return;
      }

      request = {
        key: globalThis.crypto.randomUUID(),
        input: {
          listingId: listing.id,
          quantity: amount,
          acknowledged: true,
        },
        createdAt: Date.now(),
      };

      pending.current = request;
    }

    busy.current = true;

    try {
      const claim = await mutation.mutateAsync({
        input: request.input,
        key: request.key,
      });

      pending.current = null;
      setUncertain(false);
      onReserved(claim);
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
        setUncertain(false);
        setError(failure.message);
      } else {
        setUncertain(true);

        setError(
          `${failure.message} The reservation outcome could not be confirmed. Retry the same request or check your reservations before submitting another.`,
        );
      }
    } finally {
      busy.current = false;
    }
  }

  return (
    <Card className="space-y-5">
      <div>
        <h2 className="text-heading-2">Reserve food</h2>

        <p className="mt-2 text-small text-content-secondary">
          Reserve only the portions you need and can collect
          before the pickup deadline.
        </p>
      </div>

      {!available && !uncertain ? (
        <p role="status" className="text-small text-content-secondary">
          This food cannot currently be reserved.
        </p>
      ) : (
        <form
          className="space-y-5"
          onSubmit={(event) => void submit(event)}
          noValidate
        >
          <div className="space-y-2">
            <label
              htmlFor="reservation-quantity"
              className="block font-semibold"
            >
              Number of portions
            </label>

            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                disabled={locked || !validQuantity || amount <= 1}
                aria-label="Decrease portions"
                onClick={() => setQuantity(String(amount - 1))}
              >
                -
              </Button>

              <input
                id="reservation-quantity"
                type="number"
                inputMode="numeric"
                min={1}
                max={listing.availableQuantity}
                step={1}
                value={quantity}
                disabled={locked}
                aria-invalid={!validQuantity}
                aria-describedby="reservation-availability"
                onChange={(event) => setQuantity(event.target.value)}
                className="numeric min-w-0 w-24 rounded-control border border-border-strong bg-background px-3 py-3 text-center font-semibold"
              />

              <Button
                variant="outline"
                disabled={
                  locked ||
                  !validQuantity ||
                  amount >= listing.availableQuantity
                }
                aria-label="Increase portions"
                onClick={() => setQuantity(String(amount + 1))}
              >
                +
              </Button>
            </div>

            <p
              id="reservation-availability"
              className="text-small text-content-secondary"
            >
              {formatQuantity(listing.availableQuantity)} portions
              currently available.
            </p>
          </div>

          <div className="space-y-2 rounded-control border border-border bg-surface p-4">
            <p className="font-semibold">Pickup deadline</p>

            <p>{formatDateTime(listing.pickupDeadline)}</p>

            <p className="text-small text-content-secondary">
              The exact pickup address and private pickup code
              will be available after a successful reservation.
            </p>
          </div>

          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={acknowledged}
              disabled={locked}
              onChange={(event) =>
                setAcknowledged(event.target.checked)
              }
              className="mt-1 size-5 shrink-0 accent-brand"
            />

            <span className="text-small">
              I have reviewed the food description, dietary and
              allergen information, storage instructions and pickup
              deadline. I understand the collection requirements.
            </span>
          </label>

          {error && (
            <div
              role="alert"
              className="rounded-control border border-error p-3 text-small text-error"
            >
              {error}
            </div>
          )}

          <Button
            type="submit"
            fullWidth
            isLoading={mutation.isPending}
            disabled={
              mutation.isPending ||
              (!uncertain &&
                (!available || !validQuantity || !acknowledged))
            }
          >
            {uncertain
              ? "Retry same reservation"
              : `Confirm reservation - ${validQuantity ? amount : 0} ${amount === 1 ? "portion" : "portions"}`}
          </Button>
        </form>
      )}
    </Card>
  );
}
