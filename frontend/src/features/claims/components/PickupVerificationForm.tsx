import { CollectionConfirmation } from "./CollectionConfirmation";
import {
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import type { FormEvent } from "react";

import { Button } from "../../../components/ui/Button";
import { normalizeApiError } from "../../../services/api-error";

import { useVerifyPickup } from "../hooks/useClaims";

import type {
  ClaimDetails,
  PickupVerification,
} from "../types/claim.types";

import {
  formatDateTime,
  formatQuantity,
} from "../../listings/utils/listing-format";

interface PickupVerificationFormProps {
  userId: string;
  claim: ClaimDetails;
}

export function PickupVerificationForm({
  userId,
  claim,
}: PickupVerificationFormProps) {
  const inputId = useId();
  const helpId = useId();

  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [blocked, setBlocked] = useState(false);
  const [verification, setVerification] =
    useState<PickupVerification | null>(null);

  const [now, setNow] = useState(() => Date.now());

  const busy = useRef(false);

  const mutation = useVerifyPickup(userId);

  useEffect(() => {
    const timer = window.setInterval(
      () => setNow(Date.now()),
      1000,
    );

    return () => window.clearInterval(timer);
  }, []);

  const eligible =
    Boolean(userId) &&
    claim.status === "RESERVED" &&
    claim.listing.status === "ACTIVE" &&
    claim.permissions.canVerifyPickup &&
    Date.parse(claim.listing.pickupDeadline) > now;

  const verificationExpiresAt = verification
    ? Date.parse(verification.verificationExpiresAt)
    : 0;

  const verified =
    eligible &&
    verification !== null &&
    verification.claimId === claim.id &&
    verification.quantity === claim.quantity &&
    verificationExpiresAt > now &&
    claim.pickupVerification?.verifiedAt ===
      verification.verifiedAt &&
    claim.pickupVerification?.verificationExpiresAt ===
      verification.verificationExpiresAt;

  const remainingSeconds = verified
    ? Math.max(
        0,
        Math.ceil((verificationExpiresAt - now) / 1000),
      )
    : 0;

  const minutes = Math.floor(remainingSeconds / 60);

  const seconds = String(
    remainingSeconds % 60,
  ).padStart(2, "0");

  async function handleVerify(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (
      busy.current ||
      blocked ||
      verified ||
      !eligible ||
      Date.parse(claim.listing.pickupDeadline) <= Date.now()
    ) {
      return;
    }

    setError("");
    setVerification(null);

    if (!/^[0-9]{6}$/.test(code)) {
      setError("Enter a valid six-digit pickup code.");
      return;
    }

    busy.current = true;

    const submittedCode = code;

    setCode("");

    try {
      const result = await mutation.mutateAsync({
        claimId: claim.id,
        code: submittedCode,
      });

      if (
        result.claimId !== claim.id ||
        result.quantity !== claim.quantity ||
        !Number.isFinite(
          Date.parse(result.verificationExpiresAt),
        ) ||
        Date.parse(result.verificationExpiresAt) <= Date.now()
      ) {
        setError(
          "Verification could not be confirmed. Check the reservation and verify again.",
        );

        return;
      }

      setNow(Date.now());
      setVerification(result);
    } catch (cause) {
      const failure = normalizeApiError(cause);

      if (failure.kind === "rate-limit") {
        setBlocked(true);

        setError(
          "Verification is temporarily restricted. Wait before trying again.",
        );
      } else {
        setError(failure.message);
      }
    } finally {
      mutation.reset();
      busy.current = false;
    }
  }

  if (!eligible) {
    return (
      <section className="space-y-2 border-t border-border pt-4">
        <h3 className="font-semibold">
          Pickup verification
        </h3>

        <p role="status" className="text-small text-content-secondary">
          Pickup verification is currently unavailable.
        </p>
      </section>
    );
  }

  if (verified) {
    return (
      <section className="space-y-4 border-t border-border pt-4">
        <div
          role="status"
          className="space-y-2 rounded-control border border-green-200 bg-green-50 p-4 text-green-900"
        >
          <h3 className="font-semibold">
            Pickup code verified
          </h3>

          <p className="text-small">
            Verification successful for{" "}
            {formatQuantity(claim.quantity)} reserved portions.
          </p>

          <p className="numeric text-xl font-bold">
            {minutes}:{seconds}
          </p>

          <p className="text-caption">
            Authorization expires at{" "}
            {formatDateTime(
              verification.verificationExpiresAt,
            )}
          </p>
        </div>

        <CollectionConfirmation
          key={`${userId}:${claim.id}`}
          userId={userId}
          claim={claim}
          verification={verification}
          authorized={verified}
        />
      </section>
    );
  }

  return (
    <section className="space-y-4 border-t border-border pt-4">
      <h3 className="font-semibold">
        Pickup verification
      </h3>

      <p className="text-small text-content-secondary">
        Ask the receiver for their six-digit pickup code.
        Verify it before completing the food handover.
      </p>

      {verification && (
        <p role="status" className="text-small text-content-secondary">
          Previous verification has expired or is no longer
          confirmed. Verify again before collection.
        </p>
      )}

      <form
        className="space-y-4"
        onSubmit={handleVerify}
      >
        <div className="space-y-2">
          <label
            htmlFor={inputId}
            className="block text-small font-semibold"
          >
            Six-digit pickup code
          </label>

          <input
            id={inputId}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            spellCheck={false}
            maxLength={6}
            pattern="[0-9]{6}"
            required
            value={code}
            disabled={mutation.isPending || blocked}
            aria-describedby={helpId}
            onChange={(event) => {
              setCode(
                event.target.value
                  .replace(/[^0-9]/g, "")
                  .slice(0, 6),
              );

              setError("");
            }}
            placeholder="000000"
            className="numeric w-full max-w-xs rounded-control border border-border-strong bg-background px-4 py-3 text-center text-xl font-semibold tracking-widest focus-visible:outline-2 focus-visible:outline-brand"
          />

          <p
            id={helpId}
            className="text-caption text-content-secondary"
          >
            Enter the code exactly as provided, including
            any leading zeros.
          </p>
        </div>

        {error && (
          <p role="alert" className="text-small text-error">
            {error}
          </p>
        )}

        <Button
          type="submit"
          isLoading={mutation.isPending}
          disabled={
            mutation.isPending ||
            blocked ||
            code.length !== 6
          }
        >
          Verify pickup code
        </Button>

        {blocked && (
          <p className="text-caption text-content-secondary">
            Return to this reservation after the server's
            temporary restriction has expired.
          </p>
        )}
      </form>
    </section>
  );
}
