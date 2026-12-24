import assert from "node:assert/strict";
import test from "node:test";
import { assertDemoDatabaseIdentity } from "./demo-environment.js";

const identity = {
  databaseName: "foodloop_demo",
  databaseUser: "foodloop_demo_app@127.0.0.1",
  timezone: "+00:00",
};

test("DEMO-U001: accepts only the intended local database identity", () => {
  assert.doesNotThrow(() => assertDemoDatabaseIdentity([identity]));
});

test("DEMO-U002: refuses development and test databases", () => {
  for (const databaseName of ["foodloop_dev", "foodloop_test", "foodloop"]) {
    assert.throws(() => assertDemoDatabaseIdentity([{ ...identity, databaseName }]));
  }
});

test("DEMO-U003: refuses unexpected database users", () => {
  for (const databaseUser of ["root@localhost", "foodloop_demo_app@localhost"]) {
    assert.throws(() => assertDemoDatabaseIdentity([{ ...identity, databaseUser }]));
  }
});

test("DEMO-U004: refuses non-UTC or missing identity", () => {
  assert.throws(() => assertDemoDatabaseIdentity([{ ...identity, timezone: "SYSTEM" }]));
  assert.throws(() => assertDemoDatabaseIdentity([]));
});
