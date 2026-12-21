import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";

import {
  processListingImage,
} from "../../src/modules/images/image-processing.service.js";

import {
  LocalImageStorage,
} from "../../src/modules/images/image-storage.service.js";

import {
  imageConfig,
} from "../../src/modules/images/image.config.js";

async function sampleImage(
  format: "png" | "jpeg" | "webp" = "png",
  width = 100,
  height = 80,
) {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: "#dddddd",
    },
  }).toFormat(format).toBuffer();
}

for (const format of ["png", "jpeg", "webp"] as const) {
  test(`M5 image processing accepts ${format}`, async () => {
    const result = await processListingImage(
      await sampleImage(format),
    );

    assert.equal(result.mimeType, "image/webp");
    assert.equal(result.width, 100);
    assert.equal(result.height, 80);

    const metadata = await sharp(result.buffer).metadata();

    assert.equal(metadata.format, "webp");
  });
}

test("M5 image processing resizes large photographs", async () => {
  const result = await processListingImage(
    await sampleImage("png", 2400, 1200),
  );

  assert.equal(result.width, 1600);
  assert.equal(result.height, 800);
});

test("M5 image processing does not enlarge small photographs", async () => {
  const result = await processListingImage(
    await sampleImage("png", 40, 20),
  );

  assert.equal(result.width, 40);
  assert.equal(result.height, 20);
});

test("M5 image processing rejects empty uploads", async () => {
  await assert.rejects(
    processListingImage(Buffer.alloc(0)),
    { statusCode: 400 },
  );
});

test("M5 image processing rejects oversized uploads", async () => {
  await assert.rejects(
    processListingImage(
      Buffer.alloc(imageConfig.maxUploadBytes + 1),
    ),
    { statusCode: 400 },
  );
});

test("M5 image processing rejects invalid image content", async () => {
  await assert.rejects(
    processListingImage(Buffer.from("Invalid image")),
    { statusCode: 400 },
  );
});

test("M5 image processing rejects unsupported formats", async () => {
  const input = await sharp({
    create: {
      width: 10,
      height: 10,
      channels: 3,
      background: "#dddddd",
    },
  }).tiff().toBuffer();

  await assert.rejects(
    processListingImage(input),
    { statusCode: 400 },
  );
});

test("M5 image processing strips embedded metadata", async () => {
  const input = await sharp(
    await sampleImage(),
  ).withMetadata({
    orientation: 1,
  }).jpeg().toBuffer();

  const result = await processListingImage(input);
  const metadata = await sharp(result.buffer).metadata();

  assert.equal(metadata.exif, undefined);
});

test("M5 local image storage supports the complete lifecycle", async () => {
  const directory = await mkdtemp(
    join(tmpdir(), "foodloop-image-test-"),
  );

  try {
    const storage = new LocalImageStorage(directory);
    const image = await processListingImage(
      await sampleImage(),
    );

    const stored = await storage.save(image.buffer);

    assert.match(
      stored.storageKey,
      /^[0-9a-f-]{36}\.webp$/,
    );

    assert.deepEqual(
      await storage.read(stored.storageKey),
      image.buffer,
    );

    await storage.remove(stored.storageKey);

    await assert.rejects(
      storage.read(stored.storageKey),
      { code: "ENOENT" },
    );

    await storage.remove(stored.storageKey);
  } finally {
    await rm(directory, {
      recursive: true,
      force: true,
    });
  }
});

test("M5 local image storage generates unique keys", async () => {
  const directory = await mkdtemp(
    join(tmpdir(), "foodloop-image-test-"),
  );

  try {
    const storage = new LocalImageStorage(directory);
    const image = await processListingImage(
      await sampleImage(),
    );

    const first = await storage.save(image.buffer);
    const second = await storage.save(image.buffer);

    assert.notEqual(
      first.storageKey,
      second.storageKey,
    );
  } finally {
    await rm(directory, {
      recursive: true,
      force: true,
    });
  }
});

test("M5 local image storage rejects invalid storage keys", async () => {
  const directory = await mkdtemp(
    join(tmpdir(), "foodloop-image-test-"),
  );

  try {
    const storage = new LocalImageStorage(directory);

    await assert.rejects(
      storage.read("invalid.webp"),
      /Invalid image storage key/,
    );

    await assert.rejects(
      storage.remove("invalid.webp"),
      /Invalid image storage key/,
    );
  } finally {
    await rm(directory, {
      recursive: true,
      force: true,
    });
  }
});