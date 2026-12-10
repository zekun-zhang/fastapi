const L = require('../h61/lib.js');
// synthetic per-finger pointer events (lets one finger lift alone)
async function pe(p, type, id, x, y) {
  return p.evaluate(([type, id, x, y]) => {
    const s = [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden'));
    const pt = s.createSVGPoint(); pt.x = x; pt.y = y; const r = pt.matrixTransform(s.getScreenCTM());
    const tgt = type === 'pointerdown' ? document.elementFromPoint(r.x, r.y) : (window.__cap && window.__cap[id]) || s;
    if (type === 'pointerdown') { (window.__cap = window.__cap || {})[id] = tgt; }
    tgt.dispatchEvent(new PointerEvent(type, { pointerId: 100 + id, pointerType: 'touch', clientX: r.x, clientY: r.y, bubbles: true, cancelable: true, isPrimary: false }));
    return tgt.closest('[data-piece]') ? 'piece' : (tgt.closest('[data-v]') ? 'v:' + tgt.closest('[data-v]').dataset.v : tgt.tagName);
  }, [type, id, x, y]);
}
const dn = (p, id, x, y) => pe(p, 'pointerdown', id, x, y);
const mv = (p, id, x, y) => pe(p, 'pointermove', id, x, y);
const up = (p, id, x, y) => pe(p, 'pointerup', id, x, y);
const cancel = (p, id, x, y) => pe(p, 'pointercancel', id, x, y);
async function glide(p, id, from, to, n = 6) { for (let i = 1; i <= n; i++) { await mv(p, id, from[0] + (to[0] - from[0]) * i / n, from[1] + (to[1] - from[1]) * i / n); await L.W(p, 16); } }
const wallOn = (p) => p.evaluate(() => { const s = [...document.querySelectorAll('#scene > svg')].find(s => !s.hasAttribute('hidden')); return s.querySelector('[data-k="tWall"]').classList.contains('on'); });
module.exports = { ...L, pe, dn, mv, up, cancel, glide, wallOn };
