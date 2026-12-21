/* MADE-UP stand-in for assets/skin-plan.js (same window.SkinPlan API), for the release copier tests. No real routine. */
(function(){
  const pad2 = (n) => String(n).padStart(2, '0');
  const dayNo = (ds) => Math.round((new Date(ds + 'T12:00:00') - new Date('2026-10-01T12:00:00')) / 86400000);
  function sectionsFor(profile, ds) { const s = [{ key: 'am', label: 'Morning' }, { key: 'pm', label: 'Night' }]; if (profile === 'Alex' && dayNo(ds) % 7 === 3) s.push({ key: 'mask', label: 'Mask' }); return s; }
  function details(profile, ds, section) {
    if (section === 'am') return [{ text: 'Rinse', qty: 'water', product: '' }, { text: 'Cream', qty: 'pea size', product: '' }];
    if (section === 'mask') return [{ text: 'Clay mask', qty: 'thin layer', product: '' }];
    const n = dayNo(ds); return n % 2 ? [{ text: 'Rinse', qty: '', product: '' }, { text: 'Serum', qty: '2 drops', product: '' }] : [{ text: 'Rinse', qty: '', product: '' }];
  }
  void pad2; window.SkinPlan = { sectionsFor, details, setStart() { return false; } };
})();
