
import type {
  HTMLAttributes,
} from "react";

type CardProps = HTMLAttributes<HTMLDivElement>;

export function Card({
  children,
  className = "",
  ...props
}: CardProps) {
  return (
    <div
      {...props}
      className={[
        "rounded-card border border-border",
        "bg-background p-4 sm:p-6",
        className,
      ].join(" ")}
    >
      {children}
    </div>
  );
}
