import { describe, expect, it } from "vitest";
import * as schemas from "./account-security.schemas";

const password = "FoodLoop-Test-Password-2026!";
const newPassword = "FoodLoop-New-Password-2026!";
const token = "a".repeat(43);

describe("Account security validation", () => {
  it("SEC-F001: accepts a valid email", () => {
    expect(
      schemas.forgotPasswordFormSchema.safeParse({
        email: "receiver@example.test",
      }).success,
    ).toBe(true);
  });

  it("SEC-F002: normalizes email addresses", () => {
    const result = schemas.forgotPasswordFormSchema.parse({
      email: " Receiver@Example.Test ",
    });

    expect(result.email).toBe("receiver@example.test");
  });

  it("SEC-F003: rejects invalid email addresses", () => {
    for (const email of ["", "invalid", "name@", "@example.test"]) {
      expect(
        schemas.forgotPasswordFormSchema.safeParse({
          email,
        }).success,
      ).toBe(false);
    }
  });

  it("SEC-F004: accepts a valid account token", () => {
    expect(
      schemas.accountTokenSchema.safeParse(token).success,
    ).toBe(true);
  });

  it("SEC-F005: rejects malformed account tokens", () => {
    for (const value of [
      "",
      "a".repeat(42),
      "a".repeat(44),
      "!".repeat(43),
      null,
      123,
    ]) {
      expect(
        schemas.accountTokenSchema.safeParse(value).success,
      ).toBe(false);
    }
  });

  it("SEC-F006: accepts matching reset passwords", () => {
    expect(
      schemas.resetPasswordFormSchema.safeParse({
        newPassword,
        confirmPassword: newPassword,
      }).success,
    ).toBe(true);
  });

  it("SEC-F007: rejects mismatched reset passwords", () => {
    expect(
      schemas.resetPasswordFormSchema.safeParse({
        newPassword,
        confirmPassword: password,
      }).success,
    ).toBe(false);
  });

  it("SEC-F008: rejects short reset passwords", () => {
    expect(
      schemas.resetPasswordFormSchema.safeParse({
        newPassword: "short",
        confirmPassword: "short",
      }).success,
    ).toBe(false);
  });

  it("SEC-F009: rejects excessively long passwords", () => {
    const value = "a".repeat(129);

    expect(
      schemas.resetPasswordFormSchema.safeParse({
        newPassword: value,
        confirmPassword: value,
      }).success,
    ).toBe(false);
  });

  it("SEC-F010: accepts valid password changes", () => {
    expect(
      schemas.changePasswordFormSchema.safeParse({
        currentPassword: password,
        newPassword,
        confirmPassword: newPassword,
      }).success,
    ).toBe(true);
  });

  it("SEC-F011: rejects reuse of the current password", () => {
    expect(
      schemas.changePasswordFormSchema.safeParse({
        currentPassword: password,
        newPassword: password,
        confirmPassword: password,
      }).success,
    ).toBe(false);
  });

  it("SEC-F012: rejects missing current password", () => {
    expect(
      schemas.changePasswordFormSchema.safeParse({
        currentPassword: "",
        newPassword,
        confirmPassword: newPassword,
      }).success,
    ).toBe(false);
  });

  it("SEC-F013: rejects mismatched change confirmation", () => {
    expect(
      schemas.changePasswordFormSchema.safeParse({
        currentPassword: password,
        newPassword,
        confirmPassword: password,
      }).success,
    ).toBe(false);
  });

  it("SEC-F014: accepts generic recovery responses", () => {
    expect(
      schemas.messageResponseSchema.safeParse({
        success: true,
        data: {
          message: "If eligible, an email will be sent.",
        },
      }).success,
    ).toBe(true);
  });

  it("SEC-F015: rejects empty recovery responses", () => {
    expect(
      schemas.messageResponseSchema.safeParse({
        success: true,
        data: { message: "" },
      }).success,
    ).toBe(false);
  });

  it("SEC-F016: validates successful verification", () => {
    expect(
      schemas.verificationResponseSchema.safeParse({
        success: true,
        data: { emailVerified: true },
      }).success,
    ).toBe(true);
  });

  it("SEC-F017: rejects unsuccessful verification payloads", () => {
    expect(
      schemas.verificationResponseSchema.safeParse({
        success: true,
        data: { emailVerified: false },
      }).success,
    ).toBe(false);
  });

  it("SEC-F018: validates password update response", () => {
    expect(
      schemas.passwordUpdateResponseSchema.safeParse({
        success: true,
        data: {
          passwordUpdated: true,
          requiresLogin: true,
        },
      }).success,
    ).toBe(true);
  });

  it("SEC-F019: requires login after password updates", () => {
    expect(
      schemas.passwordUpdateResponseSchema.safeParse({
        success: true,
        data: {
          passwordUpdated: true,
          requiresLogin: false,
        },
      }).success,
    ).toBe(false);
  });

  it("SEC-F020: rejects incomplete API responses", () => {
    expect(
      schemas.passwordUpdateResponseSchema.safeParse({
        success: true,
        data: {},
      }).success,
    ).toBe(false);
  });
});
