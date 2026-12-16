import { test } from "node:test";
import assert from "node:assert/strict";
import { relativeDayLabel } from "./days.ts";

// The trail labels its cards the way a reader talks about days.
const now = new Date(2026, 11, 16, 9, 30); // 16 Dec 2026, local time

test("today and yesterday are named", () => {
  assert.equal(relativeDayLabel("2026-12-16", now), "Today");
  assert.equal(relativeDayLabel("2026-12-15", now), "Yesterday");
});

test("older days this year show day and month", () => {
  assert.equal(relativeDayLabel("2026-12-14", now), "14 Dec");
  assert.equal(relativeDayLabel("2026-03-01", now), "1 Mar");
});

test("earlier years add the year", () => {
  assert.equal(relativeDayLabel("2025-12-31", now), "31 Dec 2025");
});

test("yesterday crosses a month and a year boundary", () => {
  assert.equal(relativeDayLabel("2026-11-30", new Date(2026, 11, 1)), "Yesterday");
  assert.equal(relativeDayLabel("2025-12-31", new Date(2026, 0, 1)), "Yesterday");
});

test("anything that isn't a day key gets no label", () => {
  assert.equal(relativeDayLabel("not-a-day", now), "");
});
