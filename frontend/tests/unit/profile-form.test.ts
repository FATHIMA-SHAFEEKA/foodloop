
import { describe, expect, it } from "vitest";

import {
  profileFormSchema,
  type ProfileFormValues,
} from "../../src/features/profile/schemas/profile-form.schemas";

import {
  getProfileInitials,
  toProfileFormValues,
  toProfileUpdateInput,
} from "../../src/features/profile/utils/profile-form";

const validValues: ProfileFormValues = {
  displayName: "Demo Receiver",
  phone: "+94000000000",
  organizationName: "Demo Charity",
  organizationType: "Charity",
  preferredLocation: "Colombo",
};

describe("Profile form validation and transformation", () => {
  it("AUTH-F065 accepts valid profile information", () => {
    expect(
      profileFormSchema.parse(validValues),
    ).toEqual(validValues);

    expect(
      getProfileInitials("Demo Receiver"),
    ).toBe("DR");

    expect(
      getProfileInitials(""),
    ).toBe("FL");
  });

  it("AUTH-F066 rejects empty and whitespace-only names", () => {
    for (const displayName of ["", "   "]) {
      expect(
        profileFormSchema.safeParse({
          ...validValues,
          displayName,
        }).success,
      ).toBe(false);
    }
  });

  it("AUTH-F067 enforces the display name length limit", () => {
    expect(
      profileFormSchema.safeParse({
        ...validValues,
        displayName: "a".repeat(120),
      }).success,
    ).toBe(true);

    expect(
      profileFormSchema.safeParse({
        ...validValues,
        displayName: "a".repeat(121),
      }).success,
    ).toBe(false);
  });

  it("AUTH-F068 normalizes values and converts empty optional fields", () => {
    const values = profileFormSchema.parse({
      displayName: "  Demo Receiver  ",
      phone: "   ",
      organizationName: "  Demo Charity  ",
      organizationType: "",
      preferredLocation: "  Colombo  ",
    });

    expect(toProfileUpdateInput(values)).toEqual({
      displayName: "Demo Receiver",
      phone: null,
      organizationName: "Demo Charity",
      organizationType: null,
      preferredLocation: "Colombo",
    });

    expect(
      toProfileFormValues({
        displayName: "Demo Receiver",
        phone: null,
        organizationName: null,
        organizationType: null,
        preferredLocation: null,
        profileImageUrl: null,
      }),
    ).toEqual({
      displayName: "Demo Receiver",
      phone: "",
      organizationName: "",
      organizationType: "",
      preferredLocation: "",
    });
  });

  it("AUTH-F069 enforces the phone number length limit", () => {
    expect(
      profileFormSchema.safeParse({
        ...validValues,
        phone: "1".repeat(32),
      }).success,
    ).toBe(true);

    expect(
      profileFormSchema.safeParse({
        ...validValues,
        phone: "1".repeat(33),
      }).success,
    ).toBe(false);
  });

  it("AUTH-F070 enforces the organization name length limit", () => {
    expect(
      profileFormSchema.safeParse({
        ...validValues,
        organizationName: "a".repeat(150),
      }).success,
    ).toBe(true);

    expect(
      profileFormSchema.safeParse({
        ...validValues,
        organizationName: "a".repeat(151),
      }).success,
    ).toBe(false);
  });

  it("AUTH-F071 enforces the organization type length limit", () => {
    expect(
      profileFormSchema.safeParse({
        ...validValues,
        organizationType: "a".repeat(80),
      }).success,
    ).toBe(true);

    expect(
      profileFormSchema.safeParse({
        ...validValues,
        organizationType: "a".repeat(81),
      }).success,
    ).toBe(false);
  });

  it("AUTH-F072 enforces the preferred location length limit", () => {
    expect(
      profileFormSchema.safeParse({
        ...validValues,
        preferredLocation: "a".repeat(150),
      }).success,
    ).toBe(true);

    expect(
      profileFormSchema.safeParse({
        ...validValues,
        preferredLocation: "a".repeat(151),
      }).success,
    ).toBe(false);
  });
});
