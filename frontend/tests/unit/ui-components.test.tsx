
import { describe, expect, it, vi } from "vitest";

import {
  render,
  screen,
} from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import { Button } from "../../src/components/ui/Button";
import { Input } from "../../src/components/ui/Input";
import { Card } from "../../src/components/ui/Card";

describe("Button", () => {
  it("renders its accessible label", () => {
    render(<Button>Publish listing</Button>);

    expect(
      screen.getByRole("button", {
        name: "Publish listing",
      }),
    ).toBeInTheDocument();
  });

  it("handles user clicks", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    render(
      <Button onClick={onClick}>
        Continue
      </Button>,
    );

    await user.click(
      screen.getByRole("button", {
        name: "Continue",
      }),
    );

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("prevents interaction when disabled", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    render(
      <Button disabled onClick={onClick}>
        Continue
      </Button>,
    );

    const button = screen.getByRole("button", {
      name: "Continue",
    });

    expect(button).toBeDisabled();

    await user.click(button);

    expect(onClick).not.toHaveBeenCalled();
  });

  it("disables interaction while loading", () => {
    render(
      <Button isLoading>
        Saving
      </Button>,
    );

    const button = screen.getByRole("button", {
      name: "Saving",
    });

    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
  });

  it("uses button type by default", () => {
    render(<Button>Cancel</Button>);

    expect(
      screen.getByRole("button", {
        name: "Cancel",
      }),
    ).toHaveAttribute("type", "button");
  });
});

describe("Input", () => {
  it("associates the label with the input", () => {
    render(
      <Input
        label="Email address"
        type="email"
      />,
    );

    expect(
      screen.getByLabelText("Email address"),
    ).toBeInTheDocument();
  });

  it("accepts user input", async () => {
    const user = userEvent.setup();

    render(
      <Input label="Full name" />,
    );

    const input = screen.getByLabelText("Full name");

    await user.type(input, "Test User");

    expect(input).toHaveValue("Test User");
  });

  it("exposes validation errors accessibly", () => {
    render(
      <Input
        label="Email address"
        error="Enter a valid email address."
      />,
    );

    const input = screen.getByLabelText("Email address");

    expect(input).toHaveAttribute(
      "aria-invalid",
      "true",
    );

    expect(input).toHaveAccessibleDescription(
      "Enter a valid email address.",
    );
  });

  it("exposes helper text accessibly", () => {
    render(
      <Input
        label="Password"
        type="password"
        helperText="Use at least 15 characters."
      />,
    );

    expect(
      screen.getByLabelText("Password"),
    ).toHaveAccessibleDescription(
      "Use at least 15 characters.",
    );
  });

  it("supports required fields", () => {
    render(
      <Input
        label="Food name"
        required
      />,
    );

    const input = screen.getByRole("textbox", {
      name: "Food name",
    });

    expect(input).toBeRequired();
  });
});

describe("Card", () => {
  it("renders its child content", () => {
    render(
      <Card>
        <h2>Available food</h2>
      </Card>,
    );

    expect(
      screen.getByRole("heading", {
        name: "Available food",
      }),
    ).toBeInTheDocument();
  });
});
