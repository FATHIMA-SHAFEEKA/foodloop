
import { describe, expect, it, vi } from "vitest";

import {
  render,
  screen,
} from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import {
  LoadingState,
} from "../../src/components/feedback/LoadingState";

import {
  ErrorState,
} from "../../src/components/feedback/ErrorState";

import {
  EmptyState,
} from "../../src/components/feedback/EmptyState";

describe("Feedback components", () => {
  it("renders an accessible loading status", () => {
    render(
      <LoadingState message="Loading listings..." />,
    );

    expect(
      screen.getByRole("status"),
    ).toHaveTextContent("Loading listings...");
  });

  it("renders an accessible error message", () => {
    render(
      <ErrorState message="Unable to load listings." />,
    );

    expect(
      screen.getByRole("alert"),
    ).toHaveTextContent("Unable to load listings.");
  });

  it("supports retry actions", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    render(
      <ErrorState
        message="Unable to load listings."
        onRetry={onRetry}
      />,
    );

    await user.click(
      screen.getByRole("button", {
        name: "Try again",
      }),
    );

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("renders an empty state with an action", () => {
    render(
      <EmptyState
        title="No listings"
        description="Create your first food listing."
        action={<button>Create listing</button>}
      />,
    );

    expect(
      screen.getByRole("heading", {
        name: "No listings",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", {
        name: "Create listing",
      }),
    ).toBeInTheDocument();
  });
});
