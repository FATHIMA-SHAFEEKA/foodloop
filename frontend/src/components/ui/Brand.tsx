
import { Link } from "react-router-dom";
import { Leaf } from "@phosphor-icons/react";

import { ROUTES } from "../../app/route-paths";

export function Brand() {
  return (
    <Link
      to={ROUTES.HOME}
      aria-label="FoodLoop home"
      className="inline-flex shrink-0 items-center gap-2"
    >
      <span className="flex size-9 items-center justify-center rounded-control bg-brand text-white">
        <Leaf
          size={23}
          weight="fill"
          aria-hidden="true"
        />
      </span>

      <span className="text-heading-2 font-bold text-content">
        Food<span className="text-brand">Loop</span>
      </span>
    </Link>
  );
}
