
import { Link } from "react-router-dom";
import { HandHeart, Leaf } from "@phosphor-icons/react";

import { ROUTES } from "../../app/route-paths";
import { Card } from "../../components/ui/Card";

export function HomePage() {
  return (
    <section className="page-container py-16 sm:py-24">
      <div className="mx-auto max-w-3xl text-center">
        <span className="inline-flex items-center gap-2 rounded-pill bg-brand-light px-4 py-2 text-small font-medium text-brand">
          <Leaf size={18} aria-hidden="true" />
          Surplus food redistribution
        </span>

        <h1 className="mt-6 text-display text-content sm:text-5xl">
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
            className="inline-flex min-h-11 items-center rounded-control bg-brand px-6 py-3 font-semibold text-white hover:bg-brand-hover"
          >
            Get started
          </Link>

          <Link
            to={ROUTES.LOGIN}
            className="inline-flex min-h-11 items-center rounded-control border border-border-strong px-6 py-3 font-semibold text-content"
          >
            Sign in
          </Link>
        </div>
      </div>

      <div className="mx-auto mt-12 grid max-w-3xl gap-4 sm:grid-cols-2">
        <Card>
          <Leaf
            size={32}
            className="text-brand"
            aria-hidden="true"
          />

          <h2 className="mt-4 text-heading-2">
            Donate surplus food
          </h2>

          <p className="mt-2 text-small text-content-secondary">
            Publish available food and coordinate
            collection with receivers.
          </p>
        </Card>

        <Card>
          <HandHeart
            size={32}
            className="text-brand"
            aria-hidden="true"
          />

          <h2 className="mt-4 text-heading-2">
            Discover available food
          </h2>

          <p className="mt-2 text-small text-content-secondary">
            Discover food listings and reserve
            available portions for collection.
          </p>
        </Card>
      </div>
    </section>
  );
}
