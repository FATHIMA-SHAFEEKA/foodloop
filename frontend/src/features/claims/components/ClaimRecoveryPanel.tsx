import { useState } from "react";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { normalizeApiError } from "../../../services/api-error";
import { useCreateClaim, useCancelClaim, useConfirmCollection } from "../hooks/useClaims";
import { usePendingClaim } from "../utils/pending-claim";
import type { Operation } from "../utils/pending-claim";
import { isRecoveryExpired } from "../utils/claim-recovery";
import type { CreatedClaim } from "../types/claim.types";
export function ClaimRecoveryPanel({ userId, id, operation, onReserved }: { userId: string; id: string; operation: Operation; onReserved?: (claim: CreatedClaim) => void }) {
  const { request, busy, invalid } = usePendingClaim(userId, operation, id);
  const reserve = useCreateClaim(userId);
  const cancel = useCancelClaim(userId);
  const collect = useConfirmCollection(userId);
  const [error, setError] = useState("");
  const expired = request ? isRecoveryExpired(request) : false;
  async function retry() {
    if (!request || busy || expired) return;
    setError("");
    try {
      if (operation === "reserve" && request.input) onReserved?.(await reserve.mutateAsync({ input: request.input, key: request.key }));
      else if (operation === "cancel") await cancel.mutateAsync({ id, key: request.key });
      else if (operation === "collect") await collect.mutateAsync({ id, key: request.key });
    } catch (cause) { setError(normalizeApiError(cause).message); }
  }
  return <Card className="space-y-3"><h2 className="text-heading-2">Pending {operation} request</h2>
    <p role="status">{invalid ? "Recovery storage is unavailable or invalid. Check reservation history before continuing." : expired ? "Recovery window expired. Check reservation history before taking further action." : busy ? "Processing your original request..." : "The original request may have completed. Retry using the same request key."}</p>
    {request?.input && <p>{request.input.quantity} portions</p>}
    {error && <p role="alert">{error}</p>}
    <Button disabled={busy || invalid || expired || !request} onClick={() => void retry()}>Retry original request</Button>
  </Card>;
}
