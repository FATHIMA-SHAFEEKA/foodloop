import type { MouseEvent } from "react";

export function SkipLink({ className }: { className: string }) {
  function skip(event: MouseEvent<HTMLAnchorElement>) {
    const main = document.getElementById("main-content");
    if (!main) return;

    // Move focus without changing the URL or replacing an account link fragment.
    event.preventDefault();
    main.focus({ preventScroll: true });
    main.scrollIntoView?.({ block: "start", behavior: "auto" });
  }

  return (
    <a href="#main-content" className={className} onClick={skip}>
      Skip to content
    </a>
  );
}
