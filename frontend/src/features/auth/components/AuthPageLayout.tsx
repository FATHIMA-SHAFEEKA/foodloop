import type { ReactNode } from "react";

import foodSharingImage from "../../../assets/food-sharing.webp";

interface AuthPageLayoutProps {
  title: string;
  description: string;
  children: ReactNode;
  variant?: "login" | "registration";
}

export function AuthPageLayout({
  title,
  description,
  children,
  variant = "login",
}: AuthPageLayoutProps) {
  const isRegistration = variant === "registration";

  return (
    <section className="flex flex-1 items-center bg-surface py-6 sm:py-12 lg:py-16">
      <div className="page-container">
        <div
          className={[
            "mx-auto grid max-w-6xl lg:grid-cols-[0.9fr_1.1fr]",
            isRegistration
              ? "lg:items-start lg:gap-6"
              : "overflow-hidden rounded-panel border border-border bg-background",
          ].join(" ")}
        >
          <aside
            className={[
              "hidden overflow-hidden bg-content text-white lg:flex lg:flex-col",
              isRegistration ? "rounded-panel lg:sticky lg:top-6" : "",
            ].join(" ")}
          >
            <div className="aspect-[5/4] shrink-0 overflow-hidden">
              <img
                src={foodSharingImage}
                alt=""
                width={1536}
                height={1024}
                className="size-full object-cover object-center"
                decoding="async"
              />
            </div>

            <div className="flex flex-1 flex-col justify-center px-8 py-8 xl:px-10 xl:py-10">
              <h2 className="max-w-[15ch] text-[2rem] leading-[1.15] font-bold tracking-tight xl:text-[2.5rem]">
                Good food has a second chance.
              </h2>
              <p className="mt-4 max-w-80 text-body leading-relaxed text-slate-200">
                Share surplus, find food and make a meaningful contribution to your community.
              </p>
            </div>
          </aside>

          <div
            className={[
              "flex min-w-0 items-center justify-center p-5 py-9 sm:p-10 lg:p-12",
              isRegistration ? "rounded-panel border border-border bg-background" : "",
            ].join(" ")}
          >
            <div className={isRegistration ? "w-full max-w-lg" : "w-full max-w-md"}>
              <header className="mb-8">
                <h1 className="text-heading-1 font-bold tracking-tight text-content sm:text-display">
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
