import {
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  ListingImage,
  ImagePlaceholder,
} from "../../src/features/images/ListingImage";

import {
  ListingGallery,
} from "../../src/features/images/ListingGallery";

import {
  imageContentUrl,
  MAX_IMAGES,
  MAX_IMAGE_BYTES,
} from "../../src/features/images/image.service";

const mocks = vi.hoisted(() => ({
  useListingImages: vi.fn(),
}));

vi.mock(
  "../../src/features/auth/hooks/useAuth",
  () => ({
    useAuth: () => ({
      state: {
        user: { id: "test-user" },
      },
    }),
  }),
);

vi.mock(
  "../../src/features/images/useListingImages",
  () => ({
    useListingImages: mocks.useListingImages,
  }),
);

const listingId =
  "11111111-1111-4111-8111-111111111111";

const image = {
  id: "22222222-2222-4222-8222-222222222222",
  imageUrl: "/unused",
  altText: "Fresh vegetable rice",
  sortOrder: 0,
  createdAt: "2026-12-21T10:00:00.000Z",
};

const secondImage = {
  ...image,
  id: "33333333-3333-4333-8333-333333333333",
  altText: "Prepared meals",
  sortOrder: 1,
};

beforeEach(() => {
  mocks.useListingImages.mockReturnValue({
    isPending: false,
    isError: false,
    data: [image, secondImage],
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("M5 image presentation", () => {
  it("displays an accessible image placeholder", () => {
    render(<ImagePlaceholder />);

    expect(
      screen.getByText("No photograph available"),
    ).toBeTruthy();
  });

  it("renders the correct alternative text", () => {
    render(
      <ListingImage
        listingId={listingId}
        image={image}
      />,
    );

    expect(
      screen.getByRole("img", {
        name: "Fresh vegetable rice",
      }),
    ).toBeTruthy();
  });

  it("provides fallback alternative text", () => {
    render(
      <ListingImage
        listingId={listingId}
        image={{ ...image, altText: null }}
      />,
    );

    expect(
      screen.getByRole("img", {
        name: "Food listing photograph",
      }),
    ).toBeTruthy();
  });

  it("uses the authenticated API content route", () => {
    render(
      <ListingImage
        listingId={listingId}
        image={image}
      />,
    );

    expect(
      screen.getByRole("img").getAttribute("src"),
    ).toBe(
      `/api/v1/listings/${listingId}/images/${image.id}/content`,
    );
  });

  it("uses lazy image loading", () => {
    render(
      <ListingImage
        listingId={listingId}
        image={image}
      />,
    );

    expect(
      screen.getByRole("img").getAttribute("loading"),
    ).toBe("lazy");
  });

  it("shows a placeholder when an image fails", () => {
    render(
      <ListingImage
        listingId={listingId}
        image={image}
      />,
    );

    fireEvent.error(screen.getByRole("img"));

    expect(
      screen.getByText("No photograph available"),
    ).toBeTruthy();

    expect(screen.queryByRole("img")).toBeNull();
  });
});

describe("M5 listing gallery", () => {
  it("displays the loading state", () => {
    mocks.useListingImages.mockReturnValue({
      isPending: true,
    });

    render(<ListingGallery listingId={listingId} />);

    expect(
      screen.getByRole("status").textContent,
    ).toContain("Loading photographs");
  });

  it("displays a placeholder for an empty gallery", () => {
    mocks.useListingImages.mockReturnValue({
      isPending: false,
      isError: false,
      data: [],
    });

    render(<ListingGallery listingId={listingId} />);

    expect(
      screen.getByText("No photograph available"),
    ).toBeTruthy();
  });

  it("handles a failed gallery request", () => {
    mocks.useListingImages.mockReturnValue({
      isPending: false,
      isError: true,
    });

    render(<ListingGallery listingId={listingId} />);

    expect(
      screen.getByText("No photograph available"),
    ).toBeTruthy();
  });

  it("renders every available photograph", () => {
    render(<ListingGallery listingId={listingId} />);

    expect(
      screen.getAllByRole("img"),
    ).toHaveLength(2);
  });

  it("renders only the first photograph in cover mode", () => {
    render(
      <ListingGallery
        listingId={listingId}
        coverOnly
      />,
    );

    expect(
      screen.getAllByRole("img"),
    ).toHaveLength(1);

    expect(
      screen.getByRole("img").getAttribute("alt"),
    ).toBe(image.altText);
  });

  it("scopes image queries to the current user", () => {
    render(<ListingGallery listingId={listingId} />);

    expect(
      mocks.useListingImages,
    ).toHaveBeenCalledWith("test-user", listingId);
  });
});

describe("M5 image configuration", () => {
  it("enforces the expected client upload limits", () => {
    expect(MAX_IMAGES).toBe(5);
    expect(MAX_IMAGE_BYTES).toBe(5 * 1024 * 1024);
  });

  it("constructs encoded image content URLs", () => {
    expect(
      imageContentUrl("listing id", "image id"),
    ).toBe(
      "/api/v1/listings/listing%20id/images/image%20id/content",
    );
  });
});