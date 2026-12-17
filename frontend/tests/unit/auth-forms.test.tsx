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
} from "@testing-library/react";

import {
  createMemoryRouter,
  RouterProvider,
} from "react-router-dom";

import { LoginPage } from "../../src/pages/public/LoginPage";
import { RegisterPage } from "../../src/pages/public/RegisterPage";

import {
  AuthContext,
} from "../../src/features/auth/context/auth-context";

import {
  registerAccount,
} from "../../src/features/auth/services/auth.service";

import type {
  AuthUser,
} from "../../src/features/auth/types/auth.types";

import type {
  RegisteredAccount,
} from "../../src/features/auth/types/auth-api.types";

import {
  ApiError,
} from "../../src/services/api-error";

import {
  createAuthContextValue,
} from "../helpers/auth-context";

vi.mock(
  "../../src/features/auth/services/auth.service",
  () => ({
    registerAccount: vi.fn(),
  }),
);

const login = vi.fn<
  (input: {
    email: string;
    password: string;
  }) => Promise<AuthUser>
>();

const registerMock = vi.mocked(registerAccount);

const testPassword =
  "FoodLoop-Test-Password-2026!";

const receiver: AuthUser = {
  id: "550e8400-e29b-41d4-a716-446655440000",
  email: "receiver@example.test",
  role: "RECEIVER",
};

const donor: AuthUser = {
  ...receiver,
  email: "donor@example.test",
  role: "DONOR",
};

const registeredAccount: RegisteredAccount = {
  ...receiver,
  profile: {
    displayName: "Test Receiver",
    phone: null,
    organizationName: null,
    organizationType: null,
  },
};

function renderAuthPage(
  path: string,
  state?: unknown,
) {
  const router = createMemoryRouter(
    [
      {
        path: "/login",
        element: <LoginPage />,
      },
      {
        path: "/register",
        element: <RegisterPage />,
      },
    ],
    {
      initialEntries: [
        {
          pathname: path,
          state,
        },
      ],
    },
  );

  const context = {
    ...createAuthContextValue({
      status: "unauthenticated",
      user: null,
    }),
    login,
  };

  render(
    <AuthContext.Provider value={context}>
      <RouterProvider router={router} />
    </AuthContext.Provider>,
  );

  return router;
}

function getField(label: string) {
  const escapedLabel = label.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&",
  );

  return screen.getByLabelText(
    new RegExp(
      `^${escapedLabel}\\s*\\*?$`,
      "i",
    ),
  );
}

function fillField(
  label: string,
  value: string,
) {
  fireEvent.change(
    getField(label),
    {
      target: { value },
    },
  );
}

function fillLoginForm(
  email = receiver.email,
  password = testPassword,
) {
  fillField("Email address", email);
  fillField("Password", password);
}

function fillRegistrationForm(
  password = testPassword,
  confirmation = testPassword,
) {
  fillField("Full name", "Test Receiver");
  fillField("Email address", receiver.email);
  fillField("Password", password);
  fillField("Confirm password", confirmation);
}

function submitLogin() {
  fireEvent.click(
    screen.getByRole("button", {
      name: "Sign in",
    }),
  );
}

function submitRegistration() {
  fireEvent.click(
    screen.getByRole("button", {
      name: "Create account",
    }),
  );
}

beforeEach(() => {
  vi.resetAllMocks();

  login.mockResolvedValue(receiver);

  registerMock.mockResolvedValue(
    registeredAccount,
  );
});

afterEach(() => {
  cleanup();
});

describe("Login form", () => {
  it("AUTH-F032 renders accessible login fields", () => {
    renderAuthPage("/login");

    expect(
      screen.getByRole("heading", {
        name: "Welcome back",
      }),
    ).toBeInTheDocument();

    expect(
      getField("Email address"),
    ).toHaveAttribute("autocomplete", "email");

    expect(
      getField("Password"),
    ).toHaveAttribute(
      "autocomplete",
      "current-password",
    );
  });

  it("AUTH-F033 rejects empty credentials", async () => {
    renderAuthPage("/login");

    submitLogin();

    expect(
      await screen.findByText(
        "Enter your password.",
      ),
    ).toBeInTheDocument();

    expect(login).not.toHaveBeenCalled();
  });

  it("AUTH-F034 rejects invalid email addresses", async () => {
    renderAuthPage("/login");

    fillLoginForm("invalid-email");

    submitLogin();

    expect(
      await screen.findByText(
        "Enter a valid email address.",
      ),
    ).toBeInTheDocument();

    expect(login).not.toHaveBeenCalled();
  });

  it("AUTH-F035 toggles password visibility", () => {
    renderAuthPage("/login");

    const password = getField("Password");

    expect(password).toHaveAttribute(
      "type",
      "password",
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "Show password",
      }),
    );

    expect(password).toHaveAttribute(
      "type",
      "text",
    );

    expect(
      screen.getByRole("button", {
        name: "Hide password",
      }),
    ).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(
      screen.getByRole("button", {
        name: "Hide password",
      }),
    );

    expect(password).toHaveAttribute(
      "type",
      "password",
    );

    expect(login).not.toHaveBeenCalled();
  });

  it("AUTH-F036 displays registration success and prefilled email", () => {
    renderAuthPage("/login", {
      registered: true,
      email: receiver.email,
    });

    expect(
      screen.getByRole("status"),
    ).toHaveTextContent(
      "Your account has been created successfully. Sign in to continue.",
    );

    expect(
       getField("Email address"),
    ).toHaveValue(receiver.email);
  });

  it("AUTH-F037 submits normalized receiver credentials", async () => {
    renderAuthPage("/login");

    fillLoginForm(
      "  RECEIVER@EXAMPLE.TEST  ",
    );

    submitLogin();

    await waitFor(() => {
      expect(login).toHaveBeenCalledExactlyOnceWith({
        email: receiver.email,
        password: testPassword,
      });
    });
  });

  it("AUTH-F038 submits donor credentials", async () => {
    login.mockResolvedValue(donor);

    renderAuthPage("/login");

    fillLoginForm(donor.email);

    submitLogin();

    await waitFor(() => {
      expect(login).toHaveBeenCalledExactlyOnceWith({
        email: donor.email,
        password: testPassword,
      });
    });
  });

  it("AUTH-F039 displays a safe invalid-credentials message", async () => {
    login.mockRejectedValue(
      new ApiError({
        kind: "authentication",
        code: "INVALID_CREDENTIALS",
        status: 401,
        message: "Internal authentication detail",
      }),
    );

    renderAuthPage("/login");

    fillLoginForm();

    submitLogin();

    expect(
      await screen.findByRole("alert"),
    ).toHaveTextContent(
      "The email or password is incorrect.",
    );

    expect(
      screen.queryByText(
        "Internal authentication detail",
      ),
    ).not.toBeInTheDocument();
  });

  it("AUTH-F040 handles network failures", async () => {
    login.mockRejectedValue(
      new ApiError({
        kind: "network",
        code: "NETWORK_ERROR",
        message: "Connection failed",
      }),
    );

    renderAuthPage("/login");

    fillLoginForm();

    submitLogin();

    expect(
      await screen.findByRole("alert"),
    ).toHaveTextContent(
      "Unable to connect. Check your internet connection.",
    );
  });

  it("AUTH-F041 handles rate limiting", async () => {
    login.mockRejectedValue(
      new ApiError({
        kind: "rate-limit",
        code: "RATE_LIMIT_EXCEEDED",
        status: 429,
        message: "Too many requests",
      }),
    );

    renderAuthPage("/login");

    fillLoginForm();

    submitLogin();

    expect(
      await screen.findByRole("alert"),
    ).toHaveTextContent(
      "Too many attempts. Please wait before trying again.",
    );
  });

  it("AUTH-F042 disables submission while login is pending", async () => {
    let resolveLogin!: (
      user: AuthUser,
    ) => void;

    login.mockReturnValue(
      new Promise<AuthUser>((resolve) => {
        resolveLogin = resolve;
      }),
    );

    renderAuthPage("/login");

    fillLoginForm();

    submitLogin();

    const button = await screen.findByRole(
      "button",
      {
        name: "Signing in...",
      },
    );

    expect(button).toBeDisabled();

    expect(
      getField("Password"),
    ).toBeDisabled();

    fireEvent.click(button);

    expect(login).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveLogin(receiver);
    });

    await waitFor(() => {
      expect(
        screen.getByRole("button", {
          name: "Sign in",
        }),
      ).toBeEnabled();
    });
  });
});

describe("Registration form", () => {
  it("AUTH-F043 renders both supported account roles", () => {
    renderAuthPage("/register");

    expect(
      screen.getByRole("radio", {
        name: /Donor/,
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("radio", {
        name: /Receiver/,
      }),
    ).toBeChecked();
  });

  it("AUTH-F044 allows selecting the donor role", () => {
    renderAuthPage("/register");

    fireEvent.click(
      screen.getByRole("radio", {
        name: /Donor/,
      }),
    );

    expect(
      screen.getByRole("radio", {
        name: /Donor/,
      }),
    ).toBeChecked();

    expect(
      screen.getByRole("radio", {
        name: /Receiver/,
      }),
    ).not.toBeChecked();
  });

  it("AUTH-F045 rejects missing required information", async () => {
    renderAuthPage("/register");

    submitRegistration();

    expect(
      await screen.findByText(
        "Enter your name.",
      ),
    ).toBeInTheDocument();

    expect(registerMock).not.toHaveBeenCalled();
  });

  it("AUTH-F046 rejects invalid email addresses", async () => {
    renderAuthPage("/register");

    fillRegistrationForm();

    fillField(
      "Email address",
      "invalid-email",
    );

    submitRegistration();

    expect(
      await screen.findByText(
        "Enter a valid email address.",
      ),
    ).toBeInTheDocument();

    expect(registerMock).not.toHaveBeenCalled();
  });

  it("AUTH-F047 rejects passwords shorter than 15 characters", async () => {
    renderAuthPage("/register");

    fillRegistrationForm("short", "short");

    submitRegistration();

    await waitFor(() => {
      expect(
        getField("Password"),
      ).toHaveAttribute(
        "aria-invalid",
        "true",
      );
    });

    expect(registerMock).not.toHaveBeenCalled();
  });

  it("AUTH-F048 rejects mismatched passwords", async () => {
    renderAuthPage("/register");

    fillRegistrationForm(
      testPassword,
      "Different-Test-Password!",
    );

    submitRegistration();

    expect(
      await screen.findByText(
        "Passwords do not match.",
      ),
    ).toBeInTheDocument();

    expect(registerMock).not.toHaveBeenCalled();
  });

  it("AUTH-F049 submits only required receiver fields", async () => {
    const router = renderAuthPage("/register");

    fillRegistrationForm();

    submitRegistration();

    await waitFor(() => {
      expect(
        registerMock,
      ).toHaveBeenCalledExactlyOnceWith({
        role: "RECEIVER",
        displayName: "Test Receiver",
        email: receiver.email,
        password: testPassword,
      });
    });

    expect(
      await screen.findByRole("heading", {
        name: "Welcome back",
      }),
    ).toBeInTheDocument();

    expect(
      router.state.location.pathname,
    ).toBe("/login");

    expect(
      router.state.location.state,
    ).toEqual({
      registered: true,
      email: receiver.email,
    });

    expect(login).not.toHaveBeenCalled();
  });

  it("AUTH-F050 submits donor organization information", async () => {
    registerMock.mockResolvedValue({
      ...registeredAccount,
      ...donor,
    });

    renderAuthPage("/register");

    fillRegistrationForm();

    fireEvent.click(
      screen.getByRole("radio", {
        name: /Donor/,
      }),
    );

    fillField("Full name", "  Test Donor  ");
    fillField("Email address", donor.email);
    fillField("Phone number", "+94000000000");
    fillField("Organization name", "  Test Bakery  ");
    fillField("Organization type", "Bakery");

    submitRegistration();

    await waitFor(() => {
      expect(
        registerMock,
      ).toHaveBeenCalledExactlyOnceWith({
        role: "DONOR",
        displayName: "Test Donor",
        email: donor.email,
        password: testPassword,
        phone: "+94000000000",
        organizationName: "Test Bakery",
        organizationType: "Bakery",
      });
    });

    expect(
      await screen.findByRole("heading", {
        name: "Welcome back",
      }),
    ).toBeInTheDocument();
  });

  it("AUTH-F051 handles duplicate registration", async () => {
    registerMock.mockRejectedValue(
      new ApiError({
        kind: "conflict",
        code: "EMAIL_ALREADY_EXISTS",
        status: 409,
        message: "Internal conflict detail",
      }),
    );

    const router = renderAuthPage("/register");

    fillRegistrationForm();

    submitRegistration();

    expect(
      await screen.findByRole("alert"),
    ).toHaveTextContent(
      "Unable to create an account with this email.",
    );

    expect(
      router.state.location.pathname,
    ).toBe("/register");
  });

  it("AUTH-F052 handles registration server errors", async () => {
    registerMock.mockRejectedValue(
      new ApiError({
        kind: "server",
        code: "INTERNAL_ERROR",
        status: 500,
        message: "Internal server detail",
      }),
    );

    renderAuthPage("/register");

    fillRegistrationForm();

    submitRegistration();

    expect(
      await screen.findByRole("alert"),
    ).toHaveTextContent(
      "Something went wrong on our side. Please try again later.",
    );

    expect(
      screen.queryByText("Internal server detail"),
    ).not.toBeInTheDocument();
  });

  it("AUTH-F053 prevents repeated registration while pending", async () => {
    let resolveRegistration!: (
      account: RegisteredAccount,
    ) => void;

    registerMock.mockReturnValue(
      new Promise<RegisteredAccount>((resolve) => {
        resolveRegistration = resolve;
      }),
    );

    renderAuthPage("/register");

    fillRegistrationForm();

    submitRegistration();

    const button = await screen.findByRole(
      "button",
      {
        name: "Creating account...",
      },
    );

    expect(button).toBeDisabled();

    fireEvent.click(button);

    expect(
      registerMock,
    ).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveRegistration(registeredAccount);
    });

    expect(
      await screen.findByRole("heading", {
        name: "Welcome back",
      }),
    ).toBeInTheDocument();
  });
});