
import {
  useRef,
  useState,
} from "react";

import {
  SignOut,
} from "@phosphor-icons/react";

import { useAuth } from "../hooks/useAuth";

import {
  Button,
} from "../../../components/ui/Button";

export function LogoutControl() {
  const { logout } = useAuth();

  const dialogRef =
    useRef<HTMLDialogElement>(null);

  const triggerRef =
    useRef<HTMLButtonElement | null>(null);

  const cancelButtonRef = useRef<HTMLButtonElement>(null);

  const operationRef = useRef(false);

  const [isSigningOut, setIsSigningOut] =
    useState(false);

  function openConfirmation(
    trigger: HTMLButtonElement,
  ) {
    triggerRef.current = trigger;

    dialogRef.current?.showModal();
    cancelButtonRef.current?.focus();
  }

  function closeConfirmation() {
    if (operationRef.current) {
      return;
    }

    dialogRef.current?.close();

    triggerRef.current?.focus();
  }

  async function confirmLogout() {
    if (operationRef.current) {
      return;
    }

    operationRef.current = true;
    setIsSigningOut(true);

    try {
      await logout();

      dialogRef.current?.close();
    } catch {
      // AuthProvider handles failed logout
      // by clearing private state and entering
      // its session verification error state.

      dialogRef.current?.close();
    } finally {
      operationRef.current = false;
      setIsSigningOut(false);
    }
  }

  return (
    <>
      <div className="flex items-center">
        <button
          type="button"
          aria-label="Sign out"
          title="Sign out"
          disabled={isSigningOut}
          onClick={(event) =>
            openConfirmation(
              event.currentTarget,
            )
          }
          className="flex size-11 items-center justify-center rounded-control text-error hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-50 lg:w-auto lg:gap-2 lg:px-3 lg:py-2"
        >
          <SignOut
            size={22}
            aria-hidden="true"
          />

          <span className="hidden text-small font-medium lg:inline">
            Sign out
          </span>
        </button>
      </div>

      <dialog
        ref={dialogRef}
        aria-labelledby="logout-dialog-title"
        aria-describedby="logout-dialog-description"
        aria-busy={isSigningOut}
        onCancel={(event) => {
          event.preventDefault();

          closeConfirmation();
        }}
        className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-sm rounded-panel border border-border bg-background p-6 text-content shadow-xl backdrop:bg-black/40"
      >
        <div className="flex size-12 items-center justify-center rounded-full bg-red-50 text-error">
          <SignOut
            size={26}
            aria-hidden="true"
          />
        </div>

        <h2
          id="logout-dialog-title"
          className="mt-4 text-heading-2 font-semibold text-content"
        >
          Sign out of FoodLoop?
        </h2>

        <p
          id="logout-dialog-description"
          className="mt-2 text-sm leading-relaxed text-content-secondary"
        >
          You will need to sign in again to
          access your account and workspace.
        </p>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            ref={cancelButtonRef}
            disabled={isSigningOut}
            onClick={closeConfirmation}
          >
            Cancel
          </Button>

          <Button
            type="button"
            variant="danger"
            disabled={isSigningOut}
            onClick={() => void confirmLogout()}
          >
            {isSigningOut
              ? "Signing out..."
              : "Sign out"}
          </Button>
        </div>
      </dialog>
    </>
  );
}
