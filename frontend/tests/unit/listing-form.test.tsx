import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  ListingForm,
} from "../../src/features/listings/components/ListingForm";
import type {
  OwnedListing,
} from "../../src/features/listings/types/listing.types";

const category = {
  id: "22222222-2222-4222-8222-222222222222",
  name: "Prepared meals",
  slug: "prepared-meals",
};

function fixture(
  overrides: Partial<OwnedListing> = {},
): OwnedListing {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    donorId: "33333333-3333-4333-8333-333333333333",
    categoryId: category.id,
    category,
    donor: {
      profile: {
        displayName: "Test donor",
        organizationName: null,
      },
    },
    title: "Fresh vegetable meals",
    description: "Surplus vegetable meals",
    dietaryType: "VEGETARIAN",
    allergenInformation: "Contains soy",
    storageInformation: "Keep refrigerated",
    handlingInstructions: "Follow donor instructions",
    totalQuantity: 40,
    availableQuantity: 40,
    reservedQuantity: 0,
    collectedQuantity: 0,
    unavailableQuantity: 0,
    preparedAt: null,
    packagedAt: null,
    pickupDeadline: new Date(
      Date.now() + 86400000,
    ).toISOString(),
    publicLocation: "Colombo",
    pickupAddress: "Private test address",
    pickupInstructions: null,
    latitude: null,
    longitude: null,
    status: "ACTIVE",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    cancelledAt: null,
    expiredAt: null,
    completedAt: null,
    ...overrides,
  };
}

function getForm(container: HTMLElement): HTMLFormElement {
  const form = container.querySelector("form");

  if (!form) {
    throw new Error("Listing form was not rendered.");
  }

  return form;
}

function field(
  container: HTMLElement,
  name: string,
): HTMLInputElement {
  const input = container.querySelector<HTMLInputElement>(
    `[name="${name}"]`,
  );

  if (!input) {
    throw new Error(`Missing form field: ${name}`);
  }

  return input;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("M2 listing form behaviour", () => {
  it("M2-F055 renders publication fields", () => {
    const { container } = render(
      <ListingForm
        categories={[category]}
        onSubmit={vi.fn()}
      />,
    );

    for (const name of [
      "title",
      "description",
      "categoryId",
      "dietaryType",
      "totalQuantity",
      "allergenInformation",
      "storageInformation",
      "handlingInstructions",
      "pickupDeadline",
      "publicLocation",
      "pickupAddress",
    ]) {
      expect(field(container, name)).toBeTruthy();
    }
  });

  it("M2-F056 does not submit an empty form", async () => {
    const onSubmit = vi.fn();

    const { container } = render(
      <ListingForm
        categories={[category]}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.submit(getForm(container));

    await waitFor(() => {
      expect(onSubmit).not.toHaveBeenCalled();
    });
  });

  it("M2-F057 prefills existing listing information", () => {
    const { container } = render(
      <ListingForm
        categories={[category]}
        listing={fixture()}
        onSubmit={vi.fn()}
      />,
    );

    expect(field(container, "title").value).toBe(
      "Fresh vegetable meals",
    );

    expect(field(container, "totalQuantity").value).toBe("40");

    expect(field(container, "pickupAddress").value).toBe(
      "Private test address",
    );
  });

  it("M2-F058 rejects quantity below committed inventory", async () => {
    const onSubmit = vi.fn();

    const { container } = render(
      <ListingForm
        categories={[category]}
        listing={fixture({
          availableQuantity: 25,
          reservedQuantity: 10,
          collectedQuantity: 5,
        })}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.change(
      field(container, "totalQuantity"),
      { target: { value: "14" } },
    );

    fireEvent.submit(getForm(container));

    await waitFor(() => {
      expect(onSubmit).not.toHaveBeenCalled();
    });
  });

  it("M2-F059 submits only quantity for committed listings", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    const { container } = render(
      <ListingForm
        categories={[category]}
        listing={fixture({
          availableQuantity: 25,
          reservedQuantity: 10,
          collectedQuantity: 5,
        })}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.change(
      field(container, "totalQuantity"),
      { target: { value: "50" } },
    );

    fireEvent.submit(getForm(container));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledExactlyOnceWith(
        { totalQuantity: 50 },
        expect.stringMatching(/^[A-Za-z0-9_-]{16,128}$/),
      );
    });
  });

  it("M2-F060 accepts quantity equal to committed inventory", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    const { container } = render(
      <ListingForm
        categories={[category]}
        listing={fixture({
          availableQuantity: 25,
          reservedQuantity: 10,
          collectedQuantity: 5,
        })}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.change(
      field(container, "totalQuantity"),
      { target: { value: "15" } },
    );

    fireEvent.submit(getForm(container));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledExactlyOnceWith(
        { totalQuantity: 15 },
        expect.any(String),
      );
    });
  });

  it("M2-F061 prevents duplicate in-flight submissions", async () => {
    let resolveRequest!: () => void;

    const pending = new Promise<void>((resolve) => {
      resolveRequest = resolve;
    });

    const onSubmit = vi.fn().mockReturnValue(pending);

    const { container } = render(
      <ListingForm
        categories={[category]}
        listing={fixture({
          availableQuantity: 30,
          reservedQuantity: 10,
        })}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.change(
      field(container, "totalQuantity"),
      { target: { value: "45" } },
    );

    fireEvent.submit(getForm(container));
    fireEvent.submit(getForm(container));

    expect(onSubmit).toHaveBeenCalledTimes(1);

    resolveRequest();

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /save/i }),
      ).toBeTruthy();
    });
  });

  it("M2-F062 reuses the request key after an uncertain failure", async () => {
    const onSubmit = vi.fn()
      .mockRejectedValueOnce(new Error("Connection interrupted"))
      .mockResolvedValueOnce(undefined);

    const { container } = render(
      <ListingForm
        categories={[category]}
        listing={fixture({
          availableQuantity: 30,
          reservedQuantity: 10,
        })}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.change(
      field(container, "totalQuantity"),
      { target: { value: "45" } },
    );

    fireEvent.submit(getForm(container));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
      expect(
        field(container, "totalQuantity").matches(":disabled"),
      ).toBe(false);
    });

    fireEvent.submit(getForm(container));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(2);
    });

    expect(onSubmit.mock.calls[0][1]).toBe(
      onSubmit.mock.calls[1][1],
    );
  });
});


describe("M2 final mutation regression", () => {
  it("M2-F071 submits only changed fields", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    const { container } = render(
      <ListingForm
        categories={[category]}
        listing={fixture()}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.change(field(container, "title"), {
      target: { value: "Updated vegetable meals" },
    });

    fireEvent.submit(getForm(container));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledExactlyOnceWith(
        { title: "Updated vegetable meals" },
        expect.any(String),
      );
    });
  });

  it("M2-F072 preserves unchanged timestamp precision", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    const original = fixture({
      preparedAt: "2025-01-01T08:15:37.123Z",
      packagedAt: "2025-01-01T08:25:49.456Z",
    });

    const { container } = render(
      <ListingForm
        categories={[category]}
        listing={original}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.change(field(container, "totalQuantity"), {
      target: { value: "45" },
    });

    fireEvent.submit(getForm(container));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledExactlyOnceWith(
        { totalQuantity: 45 },
        expect.any(String),
      );
    });
  });

  it("M2-F073 prevents unchanged listing submissions", () => {
    const onSubmit = vi.fn();

    const { container } = render(
      <ListingForm
        categories={[category]}
        listing={fixture()}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.submit(getForm(container));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText("No changes to save.")).toBeTruthy();
  });

  it("M2-F074 prevents unchanged quantity-only submissions", () => {
    const onSubmit = vi.fn();

    const { container } = render(
      <ListingForm
        categories={[category]}
        listing={fixture({
          reservedQuantity: 10,
          availableQuantity: 30,
        })}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.submit(getForm(container));

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("M2-F075 omits unchanged inactive category from edit", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    const { container } = render(
      <ListingForm
        categories={[]}
        listing={fixture()}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.change(field(container, "title"), {
      target: { value: "Updated food listing" },
    });

    fireEvent.submit(getForm(container));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledExactlyOnceWith(
        { title: "Updated food listing" },
        expect.any(String),
      );
    });
  });
});
