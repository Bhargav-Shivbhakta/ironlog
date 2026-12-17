// Made-up sample data for the dev page (names: Alex and Sam). Nothing here is real. ?long=1 gives very long names, ?big=1 many blocks, ?empty=1 nothing.
export const PEOPLE = ['alex', 'sam'];
export const NAMES = { alex: 'Alex', sam: 'Sam' };
const B = (start, end, activity, extra) => ({ start, end, activity, ...(extra || {}) });
export function weekdayBlocks({ long = false, big = false } = {}) {
  const L = (s) => (long ? s + ' with a very long name that keeps going and going' : s);
  const out = [B('06:30', '07:00', L('Morning run')), B('07:00', '07:30', L('Breakfast')), B('07:30', '07:45', L('Morning skin')), B('08:00', '08:45', L('Study session')), B('09:00', '11:00', L('Deep work')), B('12:30', '13:15', L('Lunch with Sam')),
    B('17:30', '18:30', L('Gym, push day')), B('18:45', '19:15', L('Tidy up')), B('19:30', '20:15', L('Dinner')), B('21:30', '22:00', L('Wind down')), B('22:00', '06:00', 'Sleep')];
  if (big) for (let i = 0; i < 14; i++) out.push(B(String(11 + Math.floor(i / 4)).padStart(2, '0') + ':' + String((i % 4) * 15).padStart(2, '0'), String(11 + Math.floor(i / 4)).padStart(2, '0') + ':' + String((i % 4) * 15 + 10).padStart(2, '0'), 'Extra block ' + (i + 1)));
  return out;
}
export const weekendBlocks = () => [B('08:30', '09:15', 'Slow breakfast'), B('13:00', '13:45', 'Lunch'), B('16:00', '17:00', 'Yoga at home'), B('19:30', '20:15', 'Dinner'), B('21:30', '22:00', 'Wind down')];
// events for the week of 2026-12-14 (Monday)
export const EVENTS = [
  { title: 'Team call', date: '2026-12-14', start: '14:00', end: '14:30', repeat: 'weekly', notes: 'Agenda is in the shared doc', url: 'https://meet.example/team' },
  { title: 'Dentist', date: '2026-12-14', start: '16:00', end: '16:45', location: 'Smile Dental, Main Street', notes: 'Bring the insurance card' },
  { title: 'Haircut', date: '2026-12-15', start: '15:00', end: '15:45', location: 'Corner Barbers' },
  { title: 'Book club', date: '2026-12-16', start: '20:15', end: '21:15', repeat: 'monthly', location: 'At a friend\u2019s' },
  { title: 'Yoga class', date: '2026-12-17', start: '18:00', end: '19:00', repeat: 'weekly', location: 'Studio 4' },
  { title: 'Movie night', date: '2026-12-18', start: '20:30', end: '22:00' },
  { title: 'Farmers market', date: '2026-12-19', start: '09:30', end: '10:45', repeat: 'weekly' },
  { title: 'Plan the week', date: '2026-12-20', start: '18:00', end: '18:30', repeat: 'weekly' },
];
