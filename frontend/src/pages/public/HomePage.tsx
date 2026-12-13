
import { Link } from "react-router-dom";
import { ArrowRight, HandHeart, Leaf } from "@phosphor-icons/react";

import { ROUTES } from "../../app/route-paths";
import { Card } from "../../components/ui/Card";

export function HomePage() {
  return (
    <section
      aria-labelledby="landing-page-heading"
      className="page-container py-12 sm:py-24"
    >
      <div className="mx-auto max-w-3xl text-center">
        <span className="inline-flex items-center gap-2 rounded-pill bg-brand-light px-4 py-2 text-small font-medium text-brand">
          <Leaf size={18} aria-hidden="true" />
          Surplus food redistribution
        </span>

        <h1
          id="landing-page-heading"
          className="mt-6 text-display text-content sm:text-5xl"
        >
          Good food deserves a second chance.
        </h1>

        <p className="mx-auto mt-5 max-w-xl text-body text-content-secondary">
          FoodLoop connects surplus food donors with
          receivers to reduce waste and support
          local communities.
        </p>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            to={ROUTES.REGISTER}
            className="inline-flex min-h-11 items-center justify-center rounded-control bg-brand px-6 py-3 font-semibold text-white hover:bg-brand-hover"
          >
            Get started
          </Link>

          <Link
            to={ROUTES.LOGIN}
            className="inline-flex min-h-11 items-center justify-center rounded-control border border-border-strong px-6 py-3 font-semibold text-content hover:bg-surface"
          >
            Sign in
          </Link>
        </div>
      </div>

      <section
        aria-labelledby="account-roles-heading"
        className="mx-auto mt-12 max-w-3xl"
      >
        <div className="mb-6 text-center">
          <h2
            id="account-roles-heading"
            className="text-heading-1 text-content"
          >
            Choose how you want to participate
          </h2>

          <p className="mt-2 text-small text-content-secondary">
            Join FoodLoop as a donor or receiver.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <div className="flex h-full flex-col">
              <div className="flex size-12 items-center justify-center rounded-control bg-brand-light">
                <Leaf
                  size={28}
                  className="text-brand"
                  aria-hidden="true"
                />
              </div>

              <p className="mt-4 text-caption font-semibold uppercase tracking-wide text-brand">
                Donor
              </p>

              <h3 className="mt-2 text-heading-2 text-content">
                Donate surplus food
              </h3>

              <p className="mt-2 flex-1 text-small text-content-secondary">
                Publish available food and coordinate
                collection with receivers.
              </p>

              <Link
                to={ROUTES.REGISTER}
                className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-control bg-brand-light px-4 py-3 text-small font-semibold text-brand hover:bg-surface"
              >
                Become a donor
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
            </div>
          </Card>

          <Card>
            <div className="flex h-full flex-col">
              <div className="flex size-12 items-center justify-center rounded-control bg-brand-light">
                <HandHeart
                  size={28}
                  className="text-brand"
                  aria-hidden="true"
                />
              </div>

              <p className="mt-4 text-caption font-semibold uppercase tracking-wide text-brand">
                Receiver
              </p>

              <h3 className="mt-2 text-heading-2 text-content">
                Discover available food
              </h3>

              <p className="mt-2 flex-1 text-small text-content-secondary">
                Discover food listings and reserve
                available portions for collection.
              </p>

              <Link
                to={ROUTES.REGISTER}
                className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-control bg-brand-light px-4 py-3 text-small font-semibold text-brand hover:bg-surface"
              >
                Become a receiver
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
            </div>
          </Card>
        </div>
      </section>
    </section>
  );
}
