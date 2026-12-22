// The laptop pages' own controls, plugged into the controller the same way the other Grocery 10 areas are (g10-index.js, G10-API.md):
// every control is data-act="g.lap<name>|<arg>" or data-chg="g.lap<name>", so one click handler serves phone sheets and laptop pages.
export const lap = { api: null, page: null };                     // api: the controller's; page: the open laptop page (laptop.js)
const to = (name) => (arg, el) => lap.page && lap.page[name](arg, el);
export default {
  actions: (api) => { lap.api = api;
    return Object.fromEntries(['go', 'back', 'more', 'item', 'itemclose', 'why', 'pick', 'pickclose', 'place', 'cat', 'only', 'menuclose'].map((k) => ['g.lap' + k, to('on' + k)])); },
  changes: (api) => { lap.api = api; return { 'g.lapsort': (a, v) => lap.page && lap.page.onsort(v) }; },
};
