// Structured data (JSON-LD) for the live landing page (launch ops 2026-12-23; LAUNCH-READINESS MK-2): what search engines and AI answer engines
// read about the product. Built by tools/landing/build-pages.mjs from the same sources as the page, so it never says something the page does not:
//   Organization          the name, the address, the logo (the 512 px app icon)
//   WebSite               the name and address
//   SoftwareApplication   the web app: name, what it is, that it runs in a browser; no price (the CEO sets prices, BL-2: no offers until then)
//   FAQPage               the questions and answers of the page's own "faq" section (site/landing/sections/faq/section.html), word for word
// One <script type="application/ld+json"> block (a data block: never run, so the page's CSP script-src 'self' does not apply to it).
// Shapes checked against schema.org's types by tools/landing/structured-data.test.mjs.

const text = (html) => String(html).replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

// the faq section's <details class="fq"><summary><span>Q</span>…</summary><p>A</p></details> -> [{q, a}]
export function faqOf(html) {
  return [...String(html).matchAll(/<details class="fq"[^>]*>\s*<summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g)]
    .map(([, q, a]) => ({ q: text(q), a: text(a) })).filter((x) => x.q && x.a);
}

export function structuredData({ origin, name, description, faq }) {
  const org = `${origin}/#organization`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': org, name, url: `${origin}/`, logo: { '@type': 'ImageObject', url: `${origin}/design/brand/wrenna/pwa/icon-512.png`, width: 512, height: 512 } },
      { '@type': 'WebSite', '@id': `${origin}/#website`, name, url: `${origin}/`, publisher: { '@id': org }, inLanguage: 'en' },
      { '@type': 'SoftwareApplication', '@id': `${origin}/#app`, name, description, url: `${origin}/app/`, applicationCategory: 'LifestyleApplication',
        operatingSystem: 'Web browser (iPhone, Android, Mac, Windows)', publisher: { '@id': org }, inLanguage: 'en' },
      { '@type': 'FAQPage', '@id': `${origin}/#faq`, url: `${origin}/#faq`, inLanguage: 'en',
        mainEntity: faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    ],
  };
}
// the tag for the page's <head>: "<" is written as \u003c, so no text in it can close the script element
export const ldTag = (data) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
