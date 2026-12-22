// What only the host knows, for Grocery family and Automations (family-plugin.js reads it). Its own tiny file, so the shell's loader can set it without loading the screens.
// {me, hid, people: () => [{id, name, child?}], links (createRestLinks / memoryLinks), helperUrl, auto: {engine (or () => Promise of the shell's engine), adapter, kv, bus, ports},
//  notify(title, body, opts), budgetSplit(split, info) -> {undo}}
export const cfg = {};
export const configureFamily = (o) => Object.assign(cfg, o);
