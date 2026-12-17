// Who may see an insight (analytics-ten.md §2 rule 10, §7 privacy.js; docs/product/sharing-model.md).
// An insight is the OWNER's, worked out from the owner's data. The owner always sees it. Anyone else sees it only if
//   (1) the definition allows partners at all (privacy.partner = 'view'; 'never' = weights, money, skin, custom questions), and
//   (2) every kind it reads has a share of at least "view" for that viewer. A missing answer counts as no share (fails closed).
// `levelOf(kind)` is the viewer's best level for that kind of the owner's data (household or circle, already OR-ed: data/sharing-levels.js).
import { rank } from '../../data/sharing-levels.js';
import { kindInfo } from '../../data/kinds.js';

// Kinds that no share can ever open, whatever a person sets (sharing-model rows, kinds.js `never`).
const NEVER = /^(skin|transactions$|budget|bills$|recurring$|debts$|accounts$|investments$|incomeSources$|taxReturns$|photos$|private$|personalPlan$)/;
export const neverShared = (kind) => NEVER.test(kind);

export const kindsOf = (def) => [...new Set(def.inputs.flatMap((i) => i.kinds))];

// Household kinds (chores, grocery, shared tasks) belong to both people of the household: no level, but only for a household member (`household: true`).
const householdKind = (k) => { const i = kindInfo(k); return !!i && i.share === 'hh'; };
export function mayView(def, { viewer, owner, levelOf = () => 'none', household = false }) {
  if (viewer === owner) return true;
  if (def.privacy.partner !== 'view') return false;
  return kindsOf(def).every((k) => !neverShared(k) && (household && householdKind(k) ? true : rank(levelOf(k)) >= rank('view')));
}
