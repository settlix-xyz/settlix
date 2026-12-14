import { test } from "node:test";
import assert from "node:assert/strict";
import { intervalSec, MIN_INTERVAL_SEC, PUBLISH_EVERY_MIN, PUBLISH_EVERY_SEC, PUBLISHER_CADENCE } from "../config/publisher";

test("the publisher defaults to one round every 10 minutes", () => {
  assert.equal(PUBLISH_EVERY_MIN, 10);
  assert.equal(PUBLISH_EVERY_SEC, 600);
  assert.equal(intervalSec(undefined), 600);
  assert.equal(intervalSec(""), 600);
  assert.match(PUBLISHER_CADENCE, /about every 10 minutes/);
});

test("a bad interval never turns into a tight loop", () => {
  for (const bad of ["abc", "10m", "-5", "1.5", "NaN", "Infinity", "1e3", " "]) assert.equal(intervalSec(bad), 600, bad);
  assert.equal(intervalSec("0"), MIN_INTERVAL_SEC);
  assert.equal(intervalSec("30"), MIN_INTERVAL_SEC);
  assert.equal(intervalSec(" 900 "), 900);
});
