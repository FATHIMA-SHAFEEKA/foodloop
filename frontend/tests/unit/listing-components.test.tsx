vi.mock("../../src/features/images/ListingGallery", () => ({
  ListingGallery: () => null,
}));

import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  ListingStatusBadge,
} from "../../src/features/listings/components/ListingStatusBadge";
import {
  ListingInventory,
} from "../../src/features/listings/components/ListingInventory";
import {
  ListingPagination,
} from "../../src/features/listings/components/ListingPagination";
import {
  ListingPageHeader,
} from "../../src/features/listings/components/ListingPageHeader";
import {
  ListingActionLink,
} from "../../src/features/listings/components/ListingActionLink";
import {
  FoodDiscoveryCard,
} from "../../src/features/listings/components/FoodDiscoveryCard";
import {
  useCurrentTime,
} from "../../src/features/listings/hooks/useCurrentTime";
import type {
  ListingSummary,
} from "../../src/features/listings/types/listing.types";

const listingId = "11111111-1111-4111-8111-111111111111";
const categoryId = "22222222-2222-4222-8222-222222222222";

function discoveryFixture(
  overrides: Partial<ListingSummary> = {},
): ListingSummary {
  return {
    id: listingId,
    title: "Fresh vegetable meals",
    donorName: "Community kitchen",
    category: "Prepared meals",
    categoryId,
    dietaryType: "VEGETARIAN",
    availableQuantity: 25,
    publicLocation: "Colombo",
    pickupDeadline: new Date(
      Date.now() + 86400000,
    ).toISOString(),
    availabilityStatus: "AVAILABLE",
    ...overrides,
  };
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("M2 listing status presentation", () => {
  it.each([
    ["ACTIVE", "Active"],
    ["COMPLETED", "Completed"],
    ["EXPIRED", "Expired"],
    ["CANCELLED", "Cancelled"],
  ] as const)(
    "M2-F033 displays %s status",
    (status, label) => {
      render(<ListingStatusBadge status={status} />);

      expect(
        screen.getByText(label, { exact: false }),
      ).toBeTruthy();
    },
  );
});

describe("M2 inventory presentation", () => {
  it("M2-F034 displays every inventory quantity", () => {
    render(
      <ListingInventory
        listing={{
          totalQuantity: 40,
          availableQuantity: 25,
          reservedQuantity: 10,
          collectedQuantity: 5,
          unavailableQuantity: 0,
        }}
      />,
    );

    for (const quantity of ["40", "25", "10", "5", "0"]) {
      expect(screen.getByText(quantity)).toBeTruthy();
    }
  });

  it("M2-F035 displays cancelled inventory", () => {
    render(
      <ListingInventory
        listing={{
          totalQuantity: 40,
          availableQuantity: 0,
          reservedQuantity: 0,
          collectedQuantity: 5,
          unavailableQuantity: 35,
        }}
      />,
    );

    expect(screen.getByText("35")).toBeTruthy();
    expect(screen.getByText("5")).toBeTruthy();
  });
});

describe("M2 pagination controls", () => {
  it("M2-F036 disables previous on the first page", () => {
    render(
      <ListingPagination
        page={1}
        totalPages={3}
        onChange={vi.fn()}
      />,
    );

    const previous = screen.getByRole(
      "button",
      { name: /previous/i },
    ) as HTMLButtonElement;

    expect(previous.disabled).toBe(true);
  });

  it("M2-F037 disables next on the last page", () => {
    render(
      <ListingPagination
        page={3}
        totalPages={3}
        onChange={vi.fn()}
      />,
    );

    const next = screen.getByRole(
      "button",
      { name: /next/i },
    ) as HTMLButtonElement;

    expect(next.disabled).toBe(true);
  });

  it("M2-F038 requests the next page", () => {
    const onChange = vi.fn();

    render(
      <ListingPagination
        page={1}
        totalPages={3}
        onChange={onChange}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /next/i }),
    );

    expect(onChange).toHaveBeenCalledExactlyOnceWith(2);
  });

  it("M2-F039 requests the previous page", () => {
    const onChange = vi.fn();

    render(
      <ListingPagination
        page={2}
        totalPages={3}
        onChange={onChange}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /previous/i }),
    );

    expect(onChange).toHaveBeenCalledExactlyOnceWith(1);
  });

  it("M2-F040 does not paginate an empty result", () => {
    render(
      <ListingPagination
        page={1}
        totalPages={0}
        onChange={vi.fn()}
      />,
    );

    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });
});

describe("M2 accessible navigation", () => {
  it("M2-F041 renders the page heading", () => {
    render(
      <ListingPageHeader
        title="Manage food listings"
        description="Review your contributions"
      />,
    );

    expect(
      screen.getByRole("heading", {
        name: "Manage food listings",
        level: 1,
      }),
    ).toBeTruthy();
  });

  it("M2-F042 renders the page description", () => {
    render(
      <ListingPageHeader
        title="My listings"
        description="Review your contributions"
      />,
    );

    expect(
      screen.getByText("Review your contributions"),
    ).toBeTruthy();
  });

  it("M2-F043 exposes the header action", () => {
    render(
      <ListingPageHeader
        title="My listings"
        description="Manage food"
        action={<button>Publish food</button>}
      />,
    );

    expect(
      screen.getByRole("button", { name: "Publish food" }),
    ).toBeTruthy();
  });

  it("M2-F044 renders a valid navigation link", () => {
    render(
      <MemoryRouter>
        <ListingActionLink to="/receiver/browse">
          Browse food
        </ListingActionLink>
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("link", { name: "Browse food" })
        .getAttribute("href"),
    ).toBe("/receiver/browse");
  });
});

describe("M2 receiver discovery cards", () => {
  function renderCard(
    overrides: Partial<ListingSummary> = {},
  ) {
    return render(
      <MemoryRouter>
        <FoodDiscoveryCard
          listing={discoveryFixture(overrides)}
        />
      </MemoryRouter>,
    );
  }

  it("M2-F045 displays the food title", () => {
    renderCard();

    expect(
      screen.getByText("Fresh vegetable meals"),
    ).toBeTruthy();
  });

  it("M2-F046 displays the donor identity", () => {
    renderCard();

    expect(
      screen.getByText("Community kitchen", {
        exact: false,
      }),
    ).toBeTruthy();
  });

  it("M2-F047 displays the public pickup location", () => {
    renderCard();

    expect(
      screen.getByText("Colombo", { exact: false }),
    ).toBeTruthy();
  });

  it("M2-F048 displays the category", () => {
    renderCard();

    expect(
      screen.getByText("Prepared meals", {
        exact: false,
      }),
    ).toBeTruthy();
  });

  it("M2-F049 links to the correct listing", () => {
    renderCard();

    const destinations = screen
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"));

    expect(destinations).toContain(
      `/receiver/browse/${listingId}`,
    );
  });

  it("M2-F050 does not expose private pickup data", () => {
    const listing = {
      ...discoveryFixture(),
      pickupAddress: "Confidential pickup address",
      pickupInstructions: "Confidential instructions",
    };

    const { container } = render(
      <MemoryRouter>
        <FoodDiscoveryCard listing={listing} />
      </MemoryRouter>,
    );

    expect(container.textContent).not.toContain(
      "Confidential pickup address",
    );

    expect(container.textContent).not.toContain(
      "Confidential instructions",
    );
  });
});

describe("M2 reactive availability clock", () => {
  it("M2-F051 initializes with the current time", () => {
    vi.useFakeTimers();

    const now = new Date("2030-01-01T12:00:00Z");

    vi.setSystemTime(now);

    const { result } = renderHook(() => useCurrentTime());

    expect(result.current).toBe(now.getTime());
  });

  it("M2-F052 updates after one second", () => {
    vi.useFakeTimers();

    const { result } = renderHook(() => useCurrentTime());

    const initial = result.current;

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(result.current).toBe(initial + 1000);
  });

  it("M2-F053 updates across multiple intervals", () => {
    vi.useFakeTimers();

    const { result } = renderHook(() => useCurrentTime());

    const initial = result.current;

    act(() => {
      vi.advanceTimersByTime(5000);
    });

    expect(result.current).toBe(initial + 5000);
  });

  it("M2-F054 clears its timer when unmounted", () => {
    vi.useFakeTimers();

    const baseline = vi.getTimerCount();

    const { unmount } = renderHook(() => useCurrentTime());

    expect(vi.getTimerCount()).toBe(baseline + 1);

    unmount();

    expect(vi.getTimerCount()).toBe(baseline);
  });
});
