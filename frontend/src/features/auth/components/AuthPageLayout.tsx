import type { ReactNode } from "react";

import {
  HandHeart,
  Leaf,
  UsersThree,
} from "@phosphor-icons/react";

interface AuthPageLayoutProps {
  title: string;
  description: string;
  children: ReactNode;
}

const benefits = [
  {
    icon: Leaf,
    title: "Reduce food waste",
    description:
      "Give surplus food another opportunity.",
  },
  {
    icon: HandHeart,
    title: "Make a meaningful contribution",
    description:
      "Connect available food with people who need it.",
  },
  {
    icon: UsersThree,
    title: "Build stronger communities",
    description:
      "Participate in a more connected food-sharing network.",
  },
];

export function AuthPageLayout({
  title,
  description,
  children,
}: AuthPageLayoutProps) {
  return (
    <section className="bg-surface py-8 sm:py-12 lg:py-16">
      <div className="page-container">
        <div className="mx-auto grid max-w-6xl overflow-hidden rounded-panel border border-border bg-background shadow-sm lg:grid-cols-[0.85fr_1.15fr]">

          <aside className="relative hidden overflow-hidden bg-brand-pressed p-10 text-white lg:flex lg:flex-col lg:justify-between">

            <div
              aria-hidden="true"
              className="absolute -right-24 -top-24 size-72 rounded-full bg-white/5"
            />

            <div
              aria-hidden="true"
              className="absolute -bottom-32 -left-20 size-80 rounded-full bg-white/5"
            />

            <div className="relative">
              <span className="inline-flex rounded-pill bg-white/10 px-4 py-2 text-caption font-semibold">
                THE FOODLOOP COMMUNITY
              </span>

              <h2 className="mt-8 text-display">
                Good food.
                <br />
                Greater impact.
              </h2>

              <p className="mt-5 leading-relaxed text-blue-100">
                A better way to share surplus food,
                reduce waste and support communities.
              </p>

              <div className="mt-12 space-y-7">
                {benefits.map((benefit) => {
                  const Icon = benefit.icon;

                  return (
                    <div
                      key={benefit.title}
                      className="flex items-start gap-4"
                    >
                      <div className="flex size-12 shrink-0 items-center justify-center rounded-card bg-white/10">
                        <Icon
                          size={25}
                          aria-hidden="true"
                        />
                      </div>

                      <div>
                        <h3 className="font-semibold">
                          {benefit.title}
                        </h3>

                        <p className="mt-1 text-small leading-relaxed text-blue-100">
                          {benefit.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <p className="relative mt-16 text-small text-blue-100">
              Share food. Reduce waste.
              Support communities.
            </p>
          </aside>

          <div className="flex items-center justify-center p-5 sm:p-10 lg:p-12">
            <div className="w-full max-w-md">
              <header className="mb-8">
                <h1 className="text-heading-1 text-content sm:text-display">
                  {title}
                </h1>

                <p className="mt-3 leading-relaxed text-content-secondary">
                  {description}
                </p>
              </header>

              {children}
            </div>
          </div>

        </div>
      </div>
    </section>
  );
}