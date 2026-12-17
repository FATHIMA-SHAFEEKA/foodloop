import assert from "node:assert/strict";
import { test } from "node:test";

import {
  updateProfileSchema,
} from "../../src/modules/profile/profile.schemas.js";

test(
  "AUTH-U040: accepts a valid display name",
  () => {
    const result = updateProfileSchema.safeParse({
      displayName: "Test Receiver",
    });

    assert.equal(result.success, true);
  },
);

test(
  "AUTH-U041: accepts all permitted profile fields",
  () => {
    const result = updateProfileSchema.safeParse({
      displayName: "Test Donor",
      phone: "0000000000",
      organizationName: "Test Bakery",
      organizationType: "Bakery",
      preferredLocation: "Colombo",
    });

    assert.equal(result.success, true);
  },
);

test(
  "AUTH-U042: trims profile field whitespace",
  () => {
    const result = updateProfileSchema.parse({
      displayName: "  Test Receiver  ",
      preferredLocation: "  Colombo  ",
    });

    assert.equal(
      result.displayName,
      "Test Receiver",
    );

    assert.equal(
      result.preferredLocation,
      "Colombo",
    );
  },
);

test(
  "AUTH-U043: accepts partial profile updates",
  () => {
    const result = updateProfileSchema.parse({
      preferredLocation: "Gampaha",
    });

    assert.deepEqual(result, {
      preferredLocation: "Gampaha",
    });
  },
);

test(
  "AUTH-U044: accepts null for nullable fields",
  () => {
    const result = updateProfileSchema.parse({
      phone: null,
      organizationName: null,
      organizationType: null,
      preferredLocation: null,
    });

    assert.deepEqual(result, {
      phone: null,
      organizationName: null,
      organizationType: null,
      preferredLocation: null,
    });
  },
);

test(
  "AUTH-U045: rejects an empty update",
  () => {
    assert.equal(
      updateProfileSchema.safeParse({}).success,
      false,
    );
  },
);

test(
  "AUTH-U046: rejects empty display names",
  () => {
    for (const displayName of ["", "   "]) {
      assert.equal(
        updateProfileSchema.safeParse({
          displayName,
        }).success,
        false,
      );
    }
  },
);

test(
  "AUTH-U047: rejects null display names",
  () => {
    assert.equal(
      updateProfileSchema.safeParse({
        displayName: null,
      }).success,
      false,
    );
  },
);

test(
  "AUTH-U048: rejects oversized display names",
  () => {
    assert.equal(
      updateProfileSchema.safeParse({
        displayName: "a".repeat(121),
      }).success,
      false,
    );
  },
);

test(
  "AUTH-U049: rejects oversized phone values",
  () => {
    assert.equal(
      updateProfileSchema.safeParse({
        phone: "1".repeat(33),
      }).success,
      false,
    );
  },
);

test(
  "AUTH-U050: rejects oversized organization fields",
  () => {
    assert.equal(
      updateProfileSchema.safeParse({
        organizationName: "a".repeat(151),
      }).success,
      false,
    );

    assert.equal(
      updateProfileSchema.safeParse({
        organizationType: "a".repeat(81),
      }).success,
      false,
    );
  },
);

test(
  "AUTH-U051: rejects oversized preferred locations",
  () => {
    assert.equal(
      updateProfileSchema.safeParse({
        preferredLocation: "a".repeat(151),
      }).success,
      false,
    );
  },
);

test(
  "AUTH-U052: rejects protected account properties",
  () => {
    const protectedProperties = {
      id: "another-user",
      userId: "another-user",
      email: "another@example.test",
      role: "DONOR",
      accountStatus: "ACTIVE",
      password: "test-password",
      passwordHash: "test-hash",
      emailVerifiedAt: null,
      profileImageUrl: "https://example.test/image",
      createdAt: "2026-12-13",
      updatedAt: "2026-12-13",
    };

    for (
      const [key, value] of
      Object.entries(protectedProperties)
    ) {
      const result = updateProfileSchema.safeParse({
        displayName: "Test User",
        [key]: value,
      });

      assert.equal(
        result.success,
        false,
        `Protected field accepted: ${key}`,
      );
    }
  },
);

test(
  "AUTH-U053: rejects invalid field types",
  () => {
    const invalidInputs = [
      { displayName: 123 },
      { phone: 123456789 },
      { organizationName: true },
      { organizationType: [] },
      { preferredLocation: {} },
    ];

    for (const input of invalidInputs) {
      assert.equal(
        updateProfileSchema.safeParse(input).success,
        false,
      );
    }
  },
);

test(
  "AUTH-U054: rejects blank optional strings",
  () => {
    const fields = [
      "phone",
      "organizationName",
      "organizationType",
      "preferredLocation",
    ];

    for (const field of fields) {
      assert.equal(
        updateProfileSchema.safeParse({
          [field]: "   ",
        }).success,
        false,
      );
    }
  },
);