import test from "node:test";
import assert from "node:assert/strict";
import { fromThisSite, pieceNumber } from "./music.ts";

test("pieceNumber takes only plain numbers in range", () => {
  assert.equal(pieceNumber("0", 8), 0);
  assert.equal(pieceNumber("7", 8), 7);
  for (const bad of ["8", "-1", "01", "1.5", "", "a", "../0", "0.bin"]) assert.equal(pieceNumber(bad, 8), null, bad);
});

test("fromThisSite trusts Sec-Fetch-Site first", () => {
  const h = (o) => new Headers(o);
  assert.equal(fromThisSite(h({ "sec-fetch-site": "same-origin" }), "a.com"), true);
  assert.equal(fromThisSite(h({ "sec-fetch-site": "cross-site", referer: "https://a.com/" }), "a.com"), false);
  assert.equal(fromThisSite(h({ "sec-fetch-site": "none" }), "a.com"), false);
});

test("fromThisSite falls back to Referer", () => {
  const h = (o) => new Headers(o);
  assert.equal(fromThisSite(h({ referer: "https://a.com/" }), "a.com"), true);
  assert.equal(fromThisSite(h({ referer: "https://a.com.evil.com/" }), "a.com"), false);
  assert.equal(fromThisSite(h({}), "a.com"), false);
});
