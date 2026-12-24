
import { useId } from "react";
import type {
  InputHTMLAttributes,
} from "react";

interface InputProps
  extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  helperText?: string;
}

export function Input({
  label,
  error,
  helperText,
  id,
  className = "",
  required,
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  const errorId = `${inputId}-error`;
  const helperId = `${inputId}-helper`;

  const describedBy = [
    props["aria-describedby"],
    error ? errorId : undefined,
    helperText ? helperId : undefined,
  ].filter(Boolean).join(" ");

  return (
    <div className="flex w-full flex-col gap-2">
      <label
        htmlFor={inputId}
        className="text-small font-semibold text-content"
      >
        {label}

        {required && (
          <span
            aria-hidden="true"
            className="ml-1 text-error"
          >
            *
          </span>
        )}
      </label>

      <input
        {...props}
        id={inputId}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={[
          "min-h-11 w-full rounded-control border",
          "bg-background px-3 py-3 text-body",
          "text-content placeholder:text-content-tertiary",
          "transition-colors disabled:bg-surface disabled:opacity-60",
          error
            ? "border-error"
            : "border-control-border hover:border-content-tertiary focus:border-brand",
          className,
        ].join(" ")}
      />

      {helperText && (
        <p
          id={helperId}
          className="text-caption text-content-secondary"
        >
          {helperText}
        </p>
      )}

      {error && (
        <p
          id={errorId}
          className="text-small text-error"
        >
          {error}
        </p>
      )}
    </div>
  );
}
