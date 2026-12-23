// Today's settings page (SPEC §5 Today): Banner, Weather and Layout. Today has no data of its own, so it has no Data group; each widget's own
// choices stay in its gear in Edit mode. Rows only (features/settings/rows.js). The name settings.js is the old sheets module (kept: the release
// build loads it later by that name), so Today's rows live here.
export const SETTINGS = {
  app: 'today',
  help: 'How Today looks: the banner at the top, the weather line and how the page is laid out.',
  groups: [
    { id: 'banner', title: 'Banner', help: 'The picture and greeting at the top of Today. On a phone or tablet, Today can be pages you swipe or one long scroll.', rows: [
      { id: 'banner', kind: 'nav', label: 'Banner', icon: 'image', open: (s) => s.ctx.act('banner.menu'), syn: 'pages long scroll replay animation picture sky' },
    ] },
    { id: 'weather', title: 'Weather', rows: [
      { id: 'wx-on', kind: 'toggle', label: 'Show weather on Today', owner: 'weather.on', value: (s) => s.wxOn !== false, rec: true,
        set: async (s, on) => { const w = await import('./weather.js'); await w.setOn(on); return () => w.setOn(!on); } },
      { id: 'wx-place', kind: 'nav', label: 'Place and second city', icon: 'map-pin', show: (s) => s.wxOn !== false, open: (s) => s.ctx.act('weather.open'), syn: 'location city forecast' },
      { id: 'wx-units', kind: 'link', label: 'Units', to: 'region', row: 'system', where: 'Language and region', value: (s) => `${s.region.units.temp} · ${s.region.units.wind}` },
    ] },
    { id: 'layout', title: 'Layout', rows: [
      { id: 'edit', kind: 'button', label: 'Edit Today', icon: 'layout-grid', open: (s) => s.ctx.act('you.edit'), syn: 'widgets arrange add remove' },
      { id: 'autoscroll', kind: 'toggle', label: 'Scroll Schedule to now', owner: 'today.autoscroll', value: (s) => s.prefs.get('autoscroll') === '1', rec: false,
        set: async (s, on) => { const was = s.prefs.get('autoscroll'); s.prefs.set('autoscroll', on ? '1' : '0'); return () => s.prefs.set('autoscroll', was); } },
    ] },
  ],
  load: async (s) => { try { s.wxOn = await (await import('./weather.js')).isOn(); } catch { s.wxOn = true; } },
};
