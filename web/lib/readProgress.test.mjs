import { test } from "node:test";
import assert from "node:assert/strict";
import { parseBridgeRead, readSlugs, readTickId } from "./readProgress.ts";

const TICK_ID = /^[a-z0-9-]{1,64}$/; // what the backend accepts

test("a topic's tick id is read-<slug> while it fits", () => {
  assert.equal(readTickId("two-pointers"), "read-two-pointers");
  const longest = "a".repeat(59);
  assert.equal(readTickId(longest), `read-${longest}`);
  assert.match(readTickId(longest), TICK_ID);
});

test("a slug too long for a tick id still gets a valid, stable, distinct id", () => {
  const a = `${"a".repeat(78)}-1`;
  const b = `${"a".repeat(78)}-2`;
  for (const slug of [a, b, "a".repeat(60)]) assert.match(readTickId(slug), TICK_ID);
  assert.equal(readTickId(a), readTickId(a));
  assert.notEqual(readTickId(a), readTickId(b));
});

test("readSlugs keeps only topics with a read tick, and ignores other ticks", () => {
  const long = "b".repeat(80);
  const topics = [{ slug: "one" }, { slug: "two" }, { slug: long }];
  const done = ["read-one", "two", "read-gone", readTickId(long)];
  assert.deepEqual(readSlugs(topics, done), new Set(["one", long]));
  assert.deepEqual(readSlugs(topics, []), new Set());
});

test("Bridge progress gives the set of read days", () => {
  assert.deepEqual(parseBridgeRead({ last: 3, read: [0, 31, 0] }), new Set([0, 31]));
  assert.deepEqual(parseBridgeRead({ read: [] }), new Set());
});

test("Bridge progress that was never saved is nothing read", () => {
  assert.deepEqual(parseBridgeRead(null), new Set());
  assert.deepEqual(parseBridgeRead({}), new Set());
});

test("Bridge progress in an unknown shape is null, not nothing read", () => {
  for (const bad of [undefined, "x", 1, [], { last: 3 }, { read: null }, { read: "0" }, { read: [32] }, { read: [-1] }, { read: [1.5] }, { read: ["1"] }]) {
    assert.equal(parseBridgeRead(bad), null);
  }
});
