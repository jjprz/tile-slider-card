"""Compare Tile Slider Card with Home Assistant's built-in tile card, side by side.

Needs a running Home Assistant with this card installed, Python Playwright and Chromium:
    HA_URL=http://homeassistant.local:8123 HA_TOKEN=<long-lived token> python tools/compare-with-tile.py light.kitchen cover.blind

For every entity it renders both cards (horizontal, vertical and in a sections grid), measures size,
border, radius, colors and the position of the icon and the texts, and fails if anything differs.
It also saves compare.png. The slider fill is the only intended difference and is hidden while measuring.
"""
import os
import sys

from playwright.sync_api import sync_playwright

URL = os.environ["HA_URL"].rstrip("/")
TOKEN = os.environ["HA_TOKEN"]
ENTITIES = sys.argv[1:] or ["sun.sun"]
CHROMIUM = os.environ.get("CHROMIUM")  # optional path to the browser

MEASURE = r"""(cards) => { const deep = (n) => !n ? '' : n.nodeType === 3 ? n.textContent : n.nodeName === 'STYLE' ? '' : [...(n.shadowRoot ? n.shadowRoot.childNodes : []), ...n.childNodes].map(deep).join(''); return cards.map((c) => {
  const r = c.shadowRoot;
  const card = r.querySelector('ha-card');
  if (!card) return { missing: true };
  const cb = card.getBoundingClientRect();
  const cs = getComputedStyle(card);
  const icon = r.querySelector('ha-tile-icon');
  const info = r.querySelector('ha-tile-info');
  const pos = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return [Math.round(b.x - cb.x), Math.round(b.y - cb.y), Math.round(b.width), Math.round(b.height)]; };
  return {
    size: [Math.round(cb.width), Math.round(cb.height)],
    border: cs.border, radius: cs.borderRadius, background: cs.backgroundColor,
    color: cs.getPropertyValue('--tile-color').trim(),
    iconColor: icon && getComputedStyle(icon).getPropertyValue('--tile-icon-color').trim(),
    interactive: icon && icon.hasAttribute('interactive'),
    icon: pos(icon), info: pos(info),
    secondary: deep(r.querySelector('state-display')).replace(/\s+/g, ' ').trim(),
    badge: (() => { const b = r.querySelector('ha-tile-badge'); if (!b) return null; const bb = b.getBoundingClientRect(); return [getComputedStyle(b).getPropertyValue('--tile-badge-background-color').trim(), Math.round(bb.x - cb.x), Math.round(bb.y - cb.y)]; })(),
  };
}); }"""

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROMIUM, args=["--no-sandbox"]) if CHROMIUM else p.chromium.launch()
    ctx = browser.new_context(viewport={"width": 900, "height": 900})
    ctx.add_init_script(
        "localStorage.setItem('hassTokens', JSON.stringify({access_token: %r, token_type: 'Bearer', expires_in: 1e9,"
        " hassUrl: %r, clientId: %r, expires: Date.now() + 1e12, refresh_token: ''}));" % (TOKEN, URL, URL + "/")
    )
    page = ctx.new_page()
    page.goto(URL)
    page.wait_for_function("() => document.querySelector('home-assistant')?.hass?.states", timeout=60000)
    page.wait_for_timeout(2000)
    failures = 0
    for variant in ({}, {"vertical": True}):
        for layout in (None, "grid"):
            pairs = page.evaluate(
                """async ([entities, extra, layout]) => {
                  const ha = document.querySelector('home-assistant');
                  const helpers = await window.loadCardHelpers();
                  ha.shadowRoot.getElementById('compare')?.remove();
                  const box = document.createElement('div');
                  box.id = 'compare';
                  box.style.cssText = 'position:fixed;inset:0;z-index:9999;background:var(--primary-background-color);padding:16px;display:grid;grid-template-columns:240px 240px;gap:8px;grid-auto-rows:' + (extra.vertical ? 120 : 56) + 'px;--row-height:56px;--row-gap:8px';
                  ha.shadowRoot.appendChild(box);
                  for (const entity of entities) {
                    for (const type of ['tile', 'custom:tile-slider-card']) {
                      const card = helpers.createCardElement({ type, entity, ...extra });
                      if (layout) card.layout = layout;
                      card.hass = ha.hass;
                      box.appendChild(card);
                    }
                  }
                  await new Promise((r) => setTimeout(r, 2500));
                  // The fill must have the card's color (a theme variable with the same name once turned it purple).
                  window.__fillErrors = [...box.querySelectorAll('tile-slider-card')].filter((c) => {
                    const r = c.shadowRoot, fill = r.querySelector('.fill'), icon = r.querySelector('ha-tile-icon');
                    if (!fill || !icon || getComputedStyle(fill).display === 'none') return false;
                    const probe = document.createElement('span');
                    probe.style.color = getComputedStyle(icon).getPropertyValue('--tile-icon-color');
                    document.body.appendChild(probe);
                    const expected = getComputedStyle(probe).color; probe.remove();
                    return getComputedStyle(fill).backgroundColor !== expected;
                  }).map((c) => c._config?.entity);
                  box.querySelectorAll('tile-slider-card').forEach((c) => c.shadowRoot.querySelector('.fill')?.style.setProperty('display', 'none'));
                  return entities.length;
                }""",
                [ENTITIES, variant, layout],
            )
            for entity in page.evaluate("() => window.__fillErrors || []"):
                failures += 1
                print(f"DIFF {entity} {variant or 'horizontal'} {layout or 'masonry'} fill: not the card's color")
            cards = page.evaluate_handle("() => [...document.querySelector('home-assistant').shadowRoot.querySelectorAll('#compare > *')]")
            data = page.evaluate(MEASURE, cards)
            for i, entity in enumerate(ENTITIES):
                tile, ours = data[2 * i], data[2 * i + 1]
                for key in tile:
                    if tile[key] != ours[key]:
                        failures += 1
                        print(f"DIFF {entity} {variant or 'horizontal'} {layout or 'masonry'} {key}: tile={tile[key]} card={ours[key]}")
            if not variant and not layout:
                for i, entity in enumerate(ENTITIES):
                    print(f"{entity}: {data[2 * i + 1].get('secondary')!r}")
                page.screenshot(path="compare.png", clip={"x": 0, "y": 0, "width": 520, "height": 32 + 64 * len(ENTITIES)})
    browser.close()
    print("OK: same as the built-in tile card" if not failures else f"{failures} differences")
    sys.exit(1 if failures else 0)
