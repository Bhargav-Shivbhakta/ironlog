// Where a thing is kept: the pantry record's `location` when it is a place; else a guess from what it is (the person can change it).
export const PLACES = ['Fridge', 'Freezer', 'Cupboard', 'Pantry shelf', 'Bathroom'];
export function placeOf(p, inv) {
  if (inv && PLACES.includes(inv.location)) return inv.location;
  const n = String((p && p.name) || '').toLowerCase(), c = String((p && p.category) || '').toLowerCase();
  if (/frozen|ice cream/.test(n) || c === 'frozen') return 'Freezer'; if (c === 'skin') return 'Bathroom'; if (c === 'household') return 'Cupboard';
  if (/milk|yog|cheese|egg|chicken|meat|fish|spinach|pepper|lettuce|butter|berr|tofu/.test(n) && !/peanut butter|powder|coconut/.test(n)) return 'Fridge';
  return 'Pantry shelf';
}
