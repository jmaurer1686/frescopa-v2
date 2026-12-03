import { readBlockConfig } from '../../scripts/aem.js';

/*
 * PLP ad: injects an image + text tile into any product list.
 *
 * Authoring (any page that has the product-list-page block):
 *   | plp-ad                                   |
 *   | positions | 3, 9                         |   final slot(s) in the grid, counted from 1
 *   | image     | (picture)                    |   optional
 *   | headline  | Gifts for every ritual       |   optional
 *   | text      | Wrapped and ready to ship.   |   optional
 *   | link      | /gifts                       |   optional (makes the whole tile a link)
 *   | button    | Shop gifts                   |   optional label shown on the tile
 *   | theme     | roast                        |   roast (default), green, amber or crema
 *
 * The ad takes one slot. The product that was there (and every product after it)
 * moves down one place. Positions count tiles, not columns, so it works at any width.
 */

const AD_CLASS = 'plp-ad-card';
const ads = []; // { pos, el }
let observer;
let scheduled = false;

function getContainer() {
  const card = document.querySelector('.product-discovery-product-list__grid .dropin-product-item-card');
  return card ? card.parentElement : null;
}

function place() {
  scheduled = false;
  const container = getContainer();
  if (!container) return;
  [...ads].sort((a, b) => a.pos - b.pos).forEach(({ pos, el }) => {
    const idx = pos - 1;
    if (container.children[idx] === el) return;
    if (el.parentElement === container) el.remove();
    const count = container.children.length;
    if (idx < count) container.insertBefore(el, container.children[idx]);
    else if (idx === count) container.append(el);
    // fewer products than the position asks for: leave the ad out
  });
}

function schedule() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(place);
}

function watch() {
  if (observer) return;
  observer = new MutationObserver(schedule);
  observer.observe(document.body, { childList: true, subtree: true });
  schedule();
}

function buildAd(cfg) {
  const link = cfg.link ? document.createElement('a') : document.createElement('div');
  link.className = `${AD_CLASS} ${AD_CLASS}--${cfg.theme}${cfg.image ? ` ${AD_CLASS}--image` : ''}`;
  if (cfg.link) {
    link.href = cfg.link;
    link.setAttribute('aria-label', cfg.headline || cfg.button || 'Promotion');
  }
  if (cfg.image) {
    const img = document.createElement('img');
    img.src = cfg.image;
    img.alt = '';
    img.loading = 'lazy';
    link.append(img);
  }
  const body = document.createElement('div');
  body.className = 'plp-ad-body';
  if (cfg.headline) {
    const h = document.createElement('p');
    h.className = 'plp-ad-headline';
    h.textContent = cfg.headline;
    body.append(h);
  }
  if (cfg.text) {
    const t = document.createElement('p');
    t.className = 'plp-ad-text';
    t.textContent = cfg.text;
    body.append(t);
  }
  if (cfg.button) {
    const b = document.createElement('span');
    b.className = 'plp-ad-button';
    b.textContent = cfg.button;
    body.append(b);
  }
  link.append(body);
  return link;
}

const text = (v) => (Array.isArray(v) ? v.join(' ') : (v || '')).toString().trim();

export default function decorate(block) {
  const config = readBlockConfig(block);
  const positions = text(config.positions || config.position)
    .split(/[\s,;]+/)
    .map((n) => parseInt(n, 10))
    .filter((n) => n > 0);
  const theme = ['roast', 'green', 'amber', 'crema'].includes(text(config.theme)) ? text(config.theme) : 'roast';
  const image = Array.isArray(config.image) ? config.image[0] : config.image;
  let link = Array.isArray(config.link) ? config.link[0] : config.link;
  if (link) {
    try {
      const u = new URL(link, window.location.href);
      link = u.origin === window.location.origin ? `${u.pathname}${u.search}` : u.href;
    } catch { /* keep as is */ }
  }
  const cfg = {
    theme,
    image: image || '',
    headline: text(config.headline),
    text: text(config.text),
    button: text(config.button),
    link: link || '',
  };

  positions.forEach((pos) => ads.push({ pos, el: buildAd(cfg) }));

  // the authored block is only configuration; hide it and its section
  block.textContent = '';
  const section = block.closest('.section');
  if (section && section.querySelectorAll(':scope > * > *').length <= 1) section.style.display = 'none';
  else block.style.display = 'none';

  if (positions.length) watch();
}
