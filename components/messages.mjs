export const openings = [
  "To whoever finds this,",
  "If you’re still awake,",
  "When the signal fades,",
  "If today was difficult,",
];
export const closings = [
  "I’m glad our paths crossed.",
  "I hope tomorrow is kinder.",
  "remember to rest. The machines can wait.",
  "I hope the thing you’re building works.",
];

export function validPair(pair) {
  return (
    Array.isArray(pair) &&
    pair.length === 2 &&
    pair.every(
      (n, i) =>
        Number.isInteger(n) &&
        n >= 0 &&
        n < (i === 0 ? openings : closings).length,
    )
  );
}
