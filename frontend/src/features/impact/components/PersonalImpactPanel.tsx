import {
  CalendarBlank,
  CheckCircle,
  ClipboardText,
  HandHeart,
  Package,
} from "@phosphor-icons/react";

import {
  useAuth,
} from "../../auth/hooks/useAuth";

import {
  usePersonalImpact,
} from "../hooks/usePersonalImpact";

const numberFormatter = new Intl.NumberFormat();

export function PersonalImpactPanel({
  variant = "default",
}: {
  variant?: "default" | "dashboard";
} = {}) {
  const isDashboard = variant === "dashboard";
  const { state } = useAuth();

  const userId = state.user?.id ?? "";

  const impact = usePersonalImpact(userId);

  if (!userId) {
    return null;
  }

  return (
    <section
      aria-labelledby="personal-impact-heading"
      className={isDashboard
        ? "donor-impact-panel"
        : "rounded-panel border border-border bg-white p-4 sm:p-6"}
    >
      <div className="mb-5 flex items-start gap-3">
        <div className="rounded-card bg-brand-light p-3 text-brand">
          <HandHeart size={26} aria-hidden="true" />
        </div>

        <div>
          <h2
            id="personal-impact-heading"
            className="text-heading-3 font-semibold text-content"
          >
            Your food impact
          </h2>

          <p className="mt-1 text-small text-content-secondary">
            Every completed collection makes a difference.
          </p>
        </div>
      </div>

      {impact.isPending ? (
        <p role="status" className="text-small text-content-secondary">
          Loading your impact statistics...
        </p>
      ) : impact.isError || !impact.data ? (
        <div className="rounded-card bg-surface p-4">
          <p role="alert" className="text-small text-content-secondary">
            Your impact statistics could not be loaded.
          </p>

          <button
            type="button"
            disabled={impact.isFetching}
            onClick={() => void impact.refetch()}
            className="mt-3 rounded-control px-3 py-2 text-small font-semibold text-brand focus-visible:outline-2 focus-visible:outline-brand"
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          <div className={isDashboard
            ? "donor-impact-grid"
            : "grid grid-cols-2 gap-3 xl:grid-cols-4"}>
            {[
              {
                label:
                  impact.data.role === "DONOR"
                    ? "Portions redistributed"
                    : "Portions collected",
                value: impact.data.lifetime.portions,
                icon: Package,
              },
              {
                label: "Completed collections",
                value: impact.data.lifetime.completedCollections,
                icon: CheckCircle,
              },
              {
                label:
                  impact.data.role === "DONOR"
                    ? "Listings published"
                    : "Reservations made",
                value: impact.data.totalActivity,
                icon: ClipboardText,
              },
              {
                label: "Portions this month",
                value: impact.data.currentMonth.portions,
                icon: CalendarBlank,
              },
            ].map((item) => (
              <div
                key={item.label}
                className={isDashboard
                  ? "donor-impact-metric"
                  : "min-w-0 rounded-card border border-border p-3 sm:p-4"}
              >
                <item.icon
                  size={22}
                  className="mb-3 text-brand"
                  aria-hidden="true"
                />

                <p className="numeric break-words text-number-lg font-semibold text-content">
                  {numberFormatter.format(item.value)}
                </p>

                <p className="mt-1 text-small text-content-secondary">
                  {item.label}
                </p>
              </div>
            ))}
          </div>

          <p className="mt-4 text-caption text-content-secondary">
            Portion totals reflect confirmed collections.
            Monthly statistics use UTC calendar months.
          </p>
        </>
      )}
    </section>
  );
}
