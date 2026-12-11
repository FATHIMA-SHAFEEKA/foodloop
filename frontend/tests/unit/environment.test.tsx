
import { describe, expect, it } from "vitest";
import {
  render,
  screen,
} from "@testing-library/react";

import userEvent from "@testing-library/user-event";
import { useState } from "react";

function TestCounter() {
  const [count, setCount] = useState(0);

  return (
    <button
      type="button"
      onClick={() => setCount((value) => value + 1)}
    >
      Count: {count}
    </button>
  );
}

describe("Frontend testing environment", () => {
  it("renders React components in the DOM", () => {
    render(<TestCounter />);

    expect(
      screen.getByRole("button", {
        name: "Count: 0",
      }),
    ).toBeInTheDocument();
  });

  it("supports user interactions", async () => {
    const user = userEvent.setup();

    render(<TestCounter />);

    await user.click(
      screen.getByRole("button", {
        name: "Count: 0",
      }),
    );

    expect(
      screen.getByRole("button", {
        name: "Count: 1",
      }),
    ).toBeInTheDocument();
  });
});
