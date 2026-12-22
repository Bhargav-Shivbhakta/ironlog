// The words a person can send: a cancellation email or letter, and scripts to ask for a lower price. Templates only; nothing is sent for them
// and nothing is promised. Square brackets are for the person to fill in.
export function cancelLetter({ name, today, amount = '' }) {
  return { subject: `Cancel my ${name} subscription`, body: `Hello,\n\nPlease cancel my ${name} subscription${amount ? ` (${amount})` : ''} and stop all further charges from today, ${today}.\nPlease confirm the cancellation and the date it takes effect in writing.\n\nName: [your name]\nAccount email or number: [your account]\n\nThank you.` };
}
export const mailto = ({ subject, body }) => `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
export const BILLS = { internet: { label: 'Internet', what: 'internet plan', ask: 'Is there a current offer, a slower plan that would suit me, or a loyalty price?' },
  phone: { label: 'Phone', what: 'phone plan', ask: 'Is there a plan that matches what I really use, or a SIM-only or loyalty price?' },
  insurance: { label: 'Insurance', what: 'insurance policy', ask: 'Can you review the price? Are there discounts I am missing, or would a different excess lower it without cover I need being lost?' } };
export function lowerBill(kind, { provider = '', price = '', other = '' } = {}) {
  const k = BILLS[kind] || BILLS.internet, p = provider.trim() || '[provider]', now = price.trim() || '[what you pay]', alt = other.trim();
  const script = [`"I'm calling about my ${k.what}. I pay ${now} and I'd like to pay less."`, alt ? `"I've seen ${alt} elsewhere for something similar."` : '"I am comparing other providers."', `"${k.ask}"`,
    'If they say no: "Could you put me through to the team that handles cancellations?"', '"What would the new price be, for how long, and is there a new contract or a fee?"', 'Write down the offer, the name of the person and the date before you agree.'];
  return { script, email: { subject: `The price of my ${k.what}`, body: `Hello ${p},\n\nI pay ${now} for my ${k.what} and I would like to pay less.${alt ? ` I have seen ${alt} elsewhere for something similar.` : ''}\n${k.ask}\nPlease send me the price, how long it lasts, and any new contract terms or fees.\n\nName: [your name]\nAccount number: [your account]\n\nThank you.` } };
}
