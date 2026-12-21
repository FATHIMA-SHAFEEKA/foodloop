import assert from "node:assert/strict";
import { before, after, test } from "node:test";
import sharp from "sharp";

import {
  api,
  API_ROOT,
  origin,
  prisma,
  createListingFixtures,
  type TestAccount,
} from "../helpers/listing-test-fixtures.js";

import {
  imageStorage,
} from "../../src/modules/images/image-storage.service.js";

const fixtures = createListingFixtures();

let donor: TestAccount;
let otherDonor: TestAccount;
let receiver: TestAccount;
let categoryId: string;
let listingId: string;
let imageId: string;
let photograph: Buffer;

const listingIds: string[] = [];

function path(id = listingId) {
  return `/listings/${id}/images`;
}

function upload(
  account: TestAccount,
  id = listingId,
  input = photograph,
) {
  return api
    .post(`${API_ROOT}${path(id)}`)
    .set("Origin", origin)
    .set("Cookie", account.cookie)
    .set("X-CSRF-Token", account.csrfToken)
    .field("altText", "Fresh prepared meals")
    .attach("image", input, {
      filename: "food.png",
      contentType: "image/png",
    });
}

function remove(
  account: TestAccount,
  id: string,
  listing = listingId,
) {
  return api
    .delete(`${API_ROOT}${path(listing)}/${id}`)
    .set("Origin", origin)
    .set("Cookie", account.cookie)
    .set("X-CSRF-Token", account.csrfToken);
}

before(async () => {
  await fixtures.connect();

  donor = await fixtures.createAccount("DONOR");
  otherDonor = await fixtures.createAccount("DONOR");
  receiver = await fixtures.createAccount("RECEIVER");

  const category = await fixtures.createCategory();
  categoryId = category.id;

  const listing = await fixtures.publish(
    donor,
    categoryId,
  );

  listingId = listing.id;
  listingIds.push(listingId);

  photograph = await sharp({
    create: {
      width: 120,
      height: 80,
      channels: 3,
      background: "#dddddd",
    },
  }).png().toBuffer();
});

after(async () => {
  try {
    if (listingIds.length > 0) {
      const images = await prisma.foodListingImage.findMany({
        where: {
          listingId: { in: listingIds },
        },
        select: { storageKey: true },
      });

      for (const image of images) {
        if (image.storageKey) {
          await imageStorage.remove(image.storageKey);
        }
      }
    }
  } finally {
    await fixtures.cleanup();
  }
});

test("M5-I-IMG01 guest cannot access images", async () => {
  await api
    .get(`${API_ROOT}${path()}`)
    .expect(401);
});

test("M5-I-IMG02 owner sees an empty gallery", async () => {
  const response = await fixtures
    .get(donor, path())
    .expect(200);

  assert.deepEqual(response.body.data, []);
});

test("M5-I-IMG03 unrelated donor cannot access gallery", async () => {
  await fixtures
    .get(otherDonor, path())
    .expect(404);
});

test("M5-I-IMG04 receiver cannot upload images", async () => {
  await upload(receiver).expect(403);
});

test("M5-I-IMG05 unrelated donor cannot upload", async () => {
  await upload(otherDonor).expect(404);
});

test("M5-I-IMG06 upload requires CSRF protection", async () => {
  await api
    .post(`${API_ROOT}${path()}`)
    .set("Origin", origin)
    .set("Cookie", donor.cookie)
    .attach("image", photograph, {
      filename: "food.png",
      contentType: "image/png",
    })
    .expect(403);
});

test("M5-I-IMG07 rejects invalid image content", async () => {
  await upload(
    donor,
    listingId,
    Buffer.from("Not a photograph"),
  ).expect(400);
});

test("M5-I-IMG08 owner can upload a valid image", async () => {
  const response = await upload(donor).expect(201);

  assert.equal(response.body.success, true);

  const image = response.body.data;

  imageId = image.id;

  assert.equal(typeof imageId, "string");
  assert.equal(image.altText, "Fresh prepared meals");
  assert.equal(image.storageKey, undefined);
});

test("M5-I-IMG09 owner can retrieve gallery metadata", async () => {
  const response = await fixtures
    .get(donor, path())
    .expect(200);

  assert.equal(response.body.data.length, 1);
  assert.equal(response.body.data[0].id, imageId);
  assert.equal(response.body.data[0].storageKey, undefined);
  assert.equal(response.headers["cache-control"] ?? "", "no-store");
});

test("M5-I-IMG10 eligible receiver can view gallery", async () => {
  const response = await fixtures
    .get(receiver, path())
    .expect(200);

  assert.equal(response.body.data[0].id, imageId);
  assert.equal(response.body.data[0].storageKey, undefined);
});

test("M5-I-IMG11 image content is returned as WebP", async () => {
  const response = await fixtures
    .get(receiver, `${path()}/${imageId}/content`)
    .expect(200);

  assert.match(
    response.headers["content-type"] ?? "",
    /^image\/webp/,
  );

  assert.match(
    response.headers["cache-control"] ?? "",
    /no-store/,
  );

  assert.equal(
    response.headers["x-content-type-options"],
    "nosniff",
  );

  const metadata = await sharp(response.body).metadata();

  assert.equal(metadata.format, "webp");
  assert.equal(metadata.width, 120);
  assert.equal(metadata.height, 80);
});

test("M5-I-IMG12 guest cannot retrieve image content", async () => {
  await api
    .get(`${API_ROOT}${path()}/${imageId}/content`)
    .expect(401);
});

test("M5-I-IMG13 unrelated donor cannot retrieve content", async () => {
  await fixtures
    .get(otherDonor, `${path()}/${imageId}/content`)
    .expect(404);
});

test("M5-I-IMG14 unrelated donor cannot delete image", async () => {
  await remove(otherDonor, imageId).expect(404);
});

test("M5-I-IMG15 receiver cannot delete image", async () => {
  await remove(receiver, imageId).expect(403);
});

test("M5-I-IMG16 concurrent uploads preserve five-image limit", async () => {
  for (let index = 0; index < 3; index += 1) {
    await upload(donor).expect(201);
  }

  const responses = await Promise.all([
    upload(donor),
    upload(donor),
  ]);

  const statuses = responses
    .map((response) => response.status)
    .sort((a, b) => a - b);

  assert.deepEqual(statuses, [201, 409]);

  const count = await prisma.foodListingImage.count({
    where: { listingId },
  });

  assert.equal(count, 5);
});

test("M5-I-IMG17 rejects uploads beyond maximum limit", async () => {
  await upload(donor).expect(409);
});

test("M5-I-IMG18 owner can delete an image", async () => {
  const image = await prisma.foodListingImage.findUniqueOrThrow({
    where: { id: imageId },
  });

  assert.ok(image.storageKey);

  await remove(donor, imageId).expect(204);

  const deleted = await prisma.foodListingImage.findUnique({
    where: { id: imageId },
  });

  assert.equal(deleted, null);

  await assert.rejects(
    imageStorage.read(image.storageKey),
    { code: "ENOENT" },
  );
});

test("M5-I-IMG19 deleted image content is unavailable", async () => {
  await fixtures
    .get(receiver, `${path()}/${imageId}/content`)
    .expect(404);
});

test("M5-I-IMG20 deletion releases an image slot", async () => {
  await upload(donor).expect(201);

  assert.equal(
    await prisma.foodListingImage.count({
      where: { listingId },
    }),
    5,
  );
});

test("M5-I-IMG21 cancelled listings hide receiver galleries", async () => {
  await fixtures
    .post(donor, `/listings/${listingId}/cancel`)
    .send({})
    .expect(200);

  await fixtures
    .get(receiver, path())
    .expect(404);

  await fixtures
    .get(donor, path())
    .expect(200);
});

test("M5-I-IMG22 cancelled listings reject new uploads", async () => {
  await upload(donor).expect(409);
});