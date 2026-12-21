import type {
  ClaimStatus,
} from "../types/claim.types";

const labels: Record<ClaimStatus, string> = {
  RESERVED: "Reserved",
  COLLECTED: "Collected",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
};

const styles: Record<ClaimStatus, string> = {
  RESERVED: "bg-brand-light text-brand",
  COLLECTED: "bg-green-50 text-green-800",
  CANCELLED: "bg-slate-100 text-slate-700",
  EXPIRED: "bg-amber-50 text-amber-900",
};

export function ClaimStatusBadge({
  status,
}: {
  status: ClaimStatus;
}) {
  return (
    <span
      className={`inline-flex rounded-pill px-3 py-1 text-caption font-semibold ${styles[status]}`}
    >
      {labels[status]}
    </span>
  );
}
