import { Button } from "../../../components/ui/Button";

interface Props {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}

export function ListingPagination({ page, totalPages, onChange }: Props) {
  if (totalPages === 0 && page === 1) return null;

  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3">
      <Button variant="outline" disabled={page <= 1}
        onClick={() => onChange(page - 1)}>
        Previous
      </Button>
      <span className="text-small text-content-secondary">
        Page {page} of {Math.max(totalPages, 1)}
      </span>
      <Button variant="outline" disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}>
        Next
      </Button>
    </nav>
  );
}
