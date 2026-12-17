// Long-content pass data (made up): words 30% longer, very long names, six-figure numbers, many rows. Used by preview.html?long=1.
import { addDays } from '../../engines/time/civil.js';
export async function seedLong(E, today) {
  const long = 'Haushaltsversicherungsbeitrag und Nebenkostenabrechnung';
  const c = (await E.put('categories', 'personal', { name: 'Außergewöhnliche Belastungen und Versicherungen', budget: 123456, color: '#2A78D6' })).id;
  for (let i = 0; i < 40; i++) await E.mk('personal', 'transactions', { amount: 1234.56 + i * 1000, type: 'expense', categoryId: c, who: null, note: i % 2 ? long : 'Supercalifragilisticexpialidocious purchase ' + i, date: addDays(today, -(i % 12)), createdAt: 9000 + i });
  await E.put('bills', 'personal', { name: 'Gebäudeversicherung für das Mehrfamilienhaus', amount: 123456.78, categoryId: c, dueDay: +addDays(today, 2).slice(8), freq: 'monthly', nextDue: null, auto: false, lastLoggedMonth: null });
}
