
import "@testing-library/jest-dom/vitest";

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";

import {
  LogoutControl,
} from "../../src/features/auth/components/LogoutControl";

import {
  AuthContext,
} from "../../src/features/auth/context/auth-context";

import {
  createAuthContextValue,
} from "../helpers/auth-context";

const logout = vi.fn<() => Promise<void>>();

// Native dialog compatibility for the test environment.

const dialogPrototype = HTMLDialogElement.prototype;

const originalShowModal = Object.getOwnPropertyDescriptor(
  dialogPrototype,
  "showModal",
);

const originalClose = Object.getOwnPropertyDescriptor(
  dialogPrototype,
  "close",
);

beforeEach(() => {
  vi.resetAllMocks();

  logout.mockResolvedValue(undefined);

  Object.defineProperty(dialogPrototype, "showModal", {
    configurable: true,
    writable: true,
    value: vi.fn(function (this: HTMLDialogElement) {
      this.setAttribute("open", "");
    }),
  });

  Object.defineProperty(dialogPrototype, "close", {
    configurable: true,
    writable: true,
    value: vi.fn(function (this: HTMLDialogElement) {
      this.removeAttribute("open");
    }),
  });
});

afterEach(() => {
  cleanup();

  if (originalShowModal) {
    Object.defineProperty(
      dialogPrototype,
      "showModal",
      originalShowModal,
    );
  } else {
    Reflect.deleteProperty(
      dialogPrototype,
      "showModal",
    );
  }

  if (originalClose) {
    Object.defineProperty(
      dialogPrototype,
      "close",
      originalClose,
    );
  } else {
    Reflect.deleteProperty(
      dialogPrototype,
      "close",
    );
  }

  vi.restoreAllMocks();
});

function renderLogout() {
  return render(
    <AuthContext.Provider
      value={{
        ...createAuthContextValue({
          status: "authenticated",
          user: {
            id: "test-receiver",
            email: "receiver@example.test",
            role: "RECEIVER",
          },
        }),
        logout,
      }}
    >
      <LogoutControl />
    </AuthContext.Provider>,
  );
}

function openDialog() {
  const trigger = screen.getByRole("button", {
    name: "Sign out",
  });

  fireEvent.click(trigger);

  return screen.getByRole("dialog", {
    name: "Sign out of FoodLoop?",
  });
}

function confirmLogout(dialog: HTMLElement) {
  fireEvent.click(
    within(dialog).getByRole("button", {
      name: "Sign out",
    }),
  );
}

describe("Logout confirmation control", () => {
  it("AUTH-F089 renders an accessible sign-out control", () => {
    renderLogout();

    expect(
      screen.getByRole("button", {
        name: "Sign out",
      }),
    ).toBeEnabled();

    expect(
      screen.queryByRole("dialog"),
    ).not.toBeInTheDocument();

    expect(logout).not.toHaveBeenCalled();
  });

  it("AUTH-F090 opens the confirmation dialog", () => {
    renderLogout();

    const dialog = openDialog();

    expect(dialog).toHaveAttribute("open");
    expect(within(dialog).getByRole("button", { name: "Cancel" })).toHaveFocus();

    expect(
      within(dialog).getByRole("heading", {
        name: "Sign out of FoodLoop?",
      }),
    ).toBeInTheDocument();

    expect(logout).not.toHaveBeenCalled();
  });

  it("AUTH-F091 cancels without terminating the session", () => {
    renderLogout();

    const trigger = screen.getByRole("button", {
      name: "Sign out",
    });

    const dialog = openDialog();

    fireEvent.click(
      within(dialog).getByRole("button", {
        name: "Cancel",
      }),
    );

    expect(dialog).not.toHaveAttribute("open");

    expect(trigger).toHaveFocus();

    expect(logout).not.toHaveBeenCalled();
  });

  it("AUTH-F092 invokes logout after confirmation", async () => {
    renderLogout();

    const dialog = openDialog();

    confirmLogout(dialog);

    await waitFor(() => {
      expect(logout).toHaveBeenCalledTimes(1);
      expect(dialog).not.toHaveAttribute("open");
    });
  });

  it("AUTH-F093 prevents duplicate requests and cancellation while pending", async () => {
    let resolveLogout!: () => void;

    logout.mockReturnValue(
      new Promise<void>((resolve) => {
        resolveLogout = resolve;
      }),
    );

    renderLogout();

    const dialog = openDialog();

    confirmLogout(dialog);

    const pendingButton = await within(
      dialog,
    ).findByRole("button", {
      name: "Signing out...",
    });

    expect(pendingButton).toBeDisabled();

    expect(
      within(dialog).getByRole("button", {
        name: "Cancel",
      }),
    ).toBeDisabled();

    expect(dialog).toHaveAttribute(
      "aria-busy",
      "true",
    );

    fireEvent.click(pendingButton);

    fireEvent(
      dialog,
      new Event("cancel", {
        cancelable: true,
      }),
    );

    expect(logout).toHaveBeenCalledTimes(1);
    expect(dialog).toHaveAttribute("open");

    await act(async () => {
      resolveLogout();
    });

    await waitFor(() => {
      expect(dialog).not.toHaveAttribute("open");
    });
  });

  it("AUTH-F094 closes the dialog safely after failed logout", async () => {
    logout.mockRejectedValue(
      new Error("Internal logout failure"),
    );

    renderLogout();

    const dialog = openDialog();

    confirmLogout(dialog);

    await waitFor(() => {
      expect(logout).toHaveBeenCalledTimes(1);
      expect(dialog).not.toHaveAttribute("open");
    });

    expect(
      screen.queryByText("Internal logout failure"),
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole("button", {
        name: "Sign out",
      }),
    ).toBeEnabled();
  });
});
