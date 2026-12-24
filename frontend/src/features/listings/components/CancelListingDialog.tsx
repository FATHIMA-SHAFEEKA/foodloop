import { isDefinitiveRejection } from "../utils/mutation-recovery";
import { useRef, useState } from "react";
import { Button } from "../../../components/ui/Button";
import { useCancelListing } from "../hooks/useListings";
import { createIdempotencyKey } from "../utils/idempotency";
import { canModifyListing } from "../utils/listing-format";
import { normalizeApiError } from "../../../services/api-error";
import type { OwnedListing } from "../types/listing.types";

export function CancelListingDialog({
  userId, listing,
}: {
  userId: string;
  listing: OwnedListing;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef<{ key: string; createdAt: number } | null>(null);
  const busy = useRef(false);
  const mutation = useCancelListing(userId);
  const [message, setMessage] = useState("");

  async function confirm() {
    if (busy.current) return;

    if (request.current &&
        Date.now() - request.current.createdAt >= 24 * 60 * 60 * 1000) {
      setMessage("The retry window has expired. Refresh and verify the listing status.");
      return;
    }

    const wasRetry = request.current !== null;

    request.current ??= {
      key: createIdempotencyKey(),
      createdAt: Date.now(),
    };

    busy.current = true;
    setMessage("");

    try {
      await mutation.mutateAsync({
        id: listing.id,
        key: request.current.key,
      });
      request.current = null;
      dialog.current?.close();
      setMessage("Listing cancelled successfully.");
    } catch (error) {
      const failure = normalizeApiError(error);

      if (!wasRetry && isDefinitiveRejection(failure)) {
        request.current = null;
      }

      setMessage(
        request.current
          ? `${failure.message} Verify the listing status or retry the same cancellation.`
          : failure.message,
      );
    } finally {
      busy.current = false;
    }
  }

  return (
    <div className="space-y-3">
      {canModifyListing(listing) && (
        <Button variant="danger" onClick={() => {
          setMessage("");
          dialog.current?.showModal();
        }}>
          Cancel listing
        </Button>
      )}

      {message && <p role="status" className="text-small">{message}</p>}

      <dialog ref={dialog} aria-labelledby="cancel-title"
        onCancel={(event) => {
          if (busy.current) event.preventDefault();
        }}
        className="donor-cancel-dialog m-auto w-[calc(100%-2rem)] max-w-md rounded-panel border border-border bg-background p-6 backdrop:bg-black/50">
        <h2 id="cancel-title" className="text-heading-2">
          Cancel this listing?
        </h2>
        <p className="mt-3 text-small text-content-secondary">
          This removes the food from discovery, cancels active reservations
          and invalidates their pickup verification. Completed collections
          will be preserved.
        </p>
        <p className="mt-3 text-small font-semibold">
          Reserved portions affected: {listing.reservedQuantity}
        </p>
        {message && <p role="alert" className="mt-3 text-small text-error">{message}</p>}
        <div className="donor-cancel-actions mt-6 flex flex-wrap justify-end gap-3">
          <Button variant="outline" autoFocus disabled={mutation.isPending}
            onClick={() => dialog.current?.close()}>
            Keep listing
          </Button>
          <Button variant="danger" isLoading={mutation.isPending}
            onClick={() => void confirm()}>
            Confirm cancellation
          </Button>
        </div>
      </dialog>
    </div>
  );
}
