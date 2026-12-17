// The two people's water for a day, side by side ("shared total"). Pure: the engine reads the partner's record through the store, which decides if it is shared.
export function shared(mine, partner) {
  const m = mine || { ml: 0, goal: 0 };
  if (!partner) return { mine: m, partner: null, together: m.ml };
  return { mine: m, partner, together: m.ml + partner.ml };
}
