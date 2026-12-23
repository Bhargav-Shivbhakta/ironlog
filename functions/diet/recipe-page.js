'use strict';
// diet.importRecipe, the part before the model (aiRun): reads the ONE public page the person typed and hands the model its text as data.
// Fetch limits are grocery-recipe.js's (https on 443 only, public addresses checked at connect time, 3 redirects, 1.5 MB, 8 s) and the AI door's own 5 calls a minute a person.
// Nothing is stored or logged. A page that cannot be read, or says nothing, never reaches the model and costs no AI units.
const page = require('../grocery-recipe');
const { fail } = require('../lib/errors');

const SHAPE = { properties: { title: { maxLength: 120 }, ingredients: { items: { maxLength: 120 } }, text: { maxLength: 6000 } } };   // how long each string handed to the model may be
const visible = (html) => String(html).replace(/<(script|style|noscript|svg|nav|header|footer)\b[\s\S]*?<\/\1\s*>/gi, ' ').replace(/<\/(li|p|div|h[1-6]|tr)>|<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();

async function prepare(ctx, { input }, get) {
  const u = page.parseUrl(input.url); if (!u) fail('input.invalid');
  let html = ''; try { html = await (get || ctx.fetchPage || page.fetchPage)(u); } catch { return { reason: 'not.found' }; }
  const x = page.extract(html);
  const text = x.ingredients.length ? '' : [x.text, visible(html)].filter(Boolean).join('\n').slice(0, 6000);
  if (!x.ingredients.length && text.length < 40) return { reason: 'not.found' };
  const servings = /"recipeYield"\s*:\s*\[?\s*"?(\d{1,2})/.exec(html);
  return { input: { title: x.title, ...(servings ? { servings: +servings[1] } : {}), ingredients: x.ingredients.slice(0, 60), text }, shape: SHAPE };
}
module.exports = { prepare, SHAPE };
