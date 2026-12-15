import assert from "node:assert/strict";
import test from "node:test";
import { openings, closings, validPair } from "../components/messages.mjs";

// A growing vocabulary needs a new review of all possible combinations.
const approved = [
  [
    "To whoever finds this,",
    "If you’re still awake,",
    "When the signal fades,",
    "If today was difficult,",
  ],
  [
    "I’m glad our paths crossed.",
    "I hope tomorrow is kinder.",
    "remember to rest. The machines can wait.",
    "I hope the thing you’re building works.",
  ],
];
const pairs = approved[0].flatMap((_, i) => approved[1].map((_, j) => [i, j]));
const invalid = [
  null,
  false,
  1,
  "custom text",
  [],
  [0],
  [0, 0, "extra"],
  ["text", 0],
  [1, "https://example.org"],
  [0, "1"],
  ["0", 1],
  [0, null],
  [false, 0],
  [1, {}],
  [[0], 1],
  { pair: [0, 1], text: "extra" },
  [-1, 0],
  [0, -1],
  [4, 1],
  [1, 4],
  [1.5, 2],
  [1, 2.5],
];

test("only reviewed phrase combinations are available", () => {
  assert.deepEqual([openings, closings], approved);
  for (const pair of pairs) assert.equal(validPair(pair), true);
  for (const value of invalid)
    assert.equal(validPair(value), false, JSON.stringify(value));
});

// Explicitly opt in with a disposable local server. These tests overwrite its slot.
const port = process.env.TEST_RELAY_PORT;
test(
  "relay rejects custom messages without changing the stored note",
  { skip: !port },
  async () => {
    assert.match(port, /^\d+$/);
    const origin = "http://127.0.0.1:" + port;
    const url = origin + "/api/transmission";
    const post = (value) =>
      fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: origin },
        body: JSON.stringify(value),
        redirect: "error",
      });
    let last;
    for (const pair of pairs) {
      const response = await post(pair);
      assert.equal(response.status, 200);
      last = (await response.json()).latest;
      assert.deepEqual(last.pair, pair);
      assert.deepEqual(Object.keys(last).sort(), ["id", "pair"]);
    }
    for (const value of invalid) {
      const response = await post(value);
      assert.equal(response.status, 400, JSON.stringify(value));
      await response.text();
    }
    const saved = await (await fetch(url)).json();
    assert.deepEqual(saved.latest, last);
  },
);
