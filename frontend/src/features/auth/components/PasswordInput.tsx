import {
  useId,
  useState,
} from "react";

import type {
  ComponentProps,
} from "react";

import {
  Eye,
  EyeSlash,
} from "@phosphor-icons/react";

import {
  Input,
} from "../../../components/ui/Input";

type PasswordInputProps = Omit<
  ComponentProps<typeof Input>,
  "type"
>;

export function PasswordInput({
  id,
  className = "",
  disabled,
  ...props
}: PasswordInputProps) {
  const generatedId = useId();

  const inputId = id ?? generatedId;

  const [visible, setVisible] =
    useState(false);

  return (
    <div className="relative">
      <Input
        {...props}
        id={inputId}
        disabled={disabled}
        type={visible ? "text" : "password"}
        className={`pr-12 ${className}`}
      />

      <button
        type="button"
        disabled={disabled}
        aria-label={
          visible
            ? `Hide ${props.label.toLowerCase()}`
            : `Show ${props.label.toLowerCase()}`
        }
        aria-controls={inputId}
        aria-pressed={visible}
        onClick={() =>
          setVisible((current) => !current)
        }
        className="absolute right-1 top-7 flex size-11 items-center justify-center rounded-control text-content-secondary hover:text-content disabled:opacity-50"
      >
        {visible ? (
          <EyeSlash
            size={20}
            aria-hidden="true"
          />
        ) : (
          <Eye
            size={20}
            aria-hidden="true"
          />
        )}
      </button>
    </div>
  );
}