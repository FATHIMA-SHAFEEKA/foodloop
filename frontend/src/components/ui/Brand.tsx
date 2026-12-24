
import { Link } from "react-router-dom";
import { Leaf } from "@phosphor-icons/react";

import { ROUTES } from "../../app/route-paths";

export function Brand({ to = ROUTES.HOME }: { to?: string }) {
  return (
    <Link
      to={to}
      aria-label="FoodLoop home"
      className="inline-flex shrink-0 items-center gap-1.5 min-[360px]:gap-2"
    >
      <span className="flex size-7 shrink-0 items-center justify-center rounded-control bg-brand text-white min-[360px]:size-8 sm:size-9">
        <Leaf
          size={23}
          weight="fill"
          aria-hidden="true"
        />
      </span>

      <span className="whitespace-nowrap text-base font-bold text-content min-[360px]:text-[18px] sm:text-heading-2">
        Food<span className="text-brand">Loop</span>
      </span>
    </Link>
  );
}
