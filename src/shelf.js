// The shelf: every game stands spine-out, and the one you're on turns to face you.
// Only the boxes that can be seen exist in the page, so a library of hundreds costs the same as ten.
import { reducedMotion } from './lib/color.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (t) => t * t * (3 - 2 * t);

export function createShelf(host, { makeBox, onChange, onPick, onTick }) {
  let games = [];
  let pos = 0;
  let target = 0;
  let index = -1;
  let raf = 0;
  let last = 0;
  let W = 0; let H = 0; let D = 0; let reach = 10;
  let drag = null;
  let tiltX = 0; let tiltY = 0; let tx = 0; let ty = 0;
  const boxes = new Map(); // index → element

  function measure() {
    const cs = getComputedStyle(host);
    H = parseFloat(cs.getPropertyValue('--box')) || 320;
    const probe = host.querySelector('.shelf-probe');
    if (probe) H = probe.offsetHeight;
    D = Math.round(clamp(H * 0.125, 28, 54));
    W = H;
    reach = Math.ceil(host.clientWidth / 2 / (D + 3)) + 1;
    host.style.setProperty('--h', `${H}px`);
    host.style.setProperty('--d', `${D}px`);
    kick();
  }

  function draw() {
    const from = Math.max(0, Math.floor(pos) - reach);
    const to = Math.min(games.length - 1, Math.ceil(pos) + reach);
    for (const [i, el] of boxes) if (i < from || i > to) { el.remove(); boxes.delete(i); }

    // footprint of each box, then slide the row so the current one sits in the middle
    const open = []; const foot = []; const centre = [];
    const gapOpen = H * 0.09;
    let x = 0;
    for (let i = from; i <= to; i += 1) {
      const o = smooth(clamp(1 - Math.abs(i - pos), 0, 1));
      const f = D + 3 + (W + gapOpen * 2 - D) * o;
      open.push(o); foot.push(f);
      centre.push(x + f / 2);
      x += f;
    }
    const base = clamp(Math.floor(pos), 0, games.length - 1);
    const frac = pos - base;
    const c0 = centre[base - from];
    const c1 = centre[Math.min(to, base + 1) - from];
    const mid = c0 + (c1 - c0) * frac;

    for (let i = from; i <= to; i += 1) {
      let el = boxes.get(i);
      if (!el) {
        el = makeBox(games[i]);
        el.dataset.i = i;
        boxes.set(i, el);
        host.appendChild(el);
      }
      const o = open[i - from];
      const rest = 13; // the picked box keeps a sliver of its spine in view
      const deg = 90 - (90 - rest) * o + tiltY * o;
      const a = (deg * Math.PI) / 180;
      const back = (W / 2) * Math.abs(Math.sin(a)) + (D / 2) * Math.abs(Math.cos(a));
      const dx = centre[i - from] - mid;
      el.style.transform = `translate3d(${dx.toFixed(2)}px,0,${(-back + o * H * 0.16).toFixed(2)}px) rotateX(${(tiltX * o).toFixed(2)}deg) rotateY(${deg.toFixed(2)}deg)`;
      const state = o > 0.02 ? 'open' : 'spine';
      if (el.dataset.s !== state) el.dataset.s = state;
      el.style.setProperty('--shade', (0.42 * (1 - o) * clamp(Math.abs(dx) / (host.clientWidth * 0.55), 0, 1)).toFixed(3));
    }
  }

  function frame(t) {
    raf = 0;
    const dt = clamp((t - last) / 1000, 0.001, 0.05);
    last = t;
    if (!drag?.moved) {
      const k = reducedMotion() ? 1 : 1 - Math.exp(-dt * 11);
      pos += (target - pos) * k;
      if (Math.abs(target - pos) < 0.0006) pos = target;
    }
    tiltX += (tx - tiltX) * 0.16; tiltY += (ty - tiltY) * 0.16;
    if (Math.abs(tx - tiltX) < 0.02) tiltX = tx;
    if (Math.abs(ty - tiltY) < 0.02) tiltY = ty;
    draw();
    const now = clamp(Math.round(drag?.moved ? pos : target), 0, games.length - 1);
    if (now !== index) { index = now; onChange(games[index], index); }
    if (pos !== target || tiltX !== tx || tiltY !== ty || drag?.moved) kick();
  }
  function kick() {
    if (raf || !games.length) return;
    if (performance.now() - last > 100) last = performance.now() - 16;
    raf = requestAnimationFrame(frame);
  }

  function go(i, { jump = false } = {}) {
    const n = clamp(i, 0, games.length - 1);
    if (n === target && !jump) return false;
    target = n;
    if (jump) pos = n;
    // a long jump shouldn't riffle through a hundred boxes
    else if (Math.abs(n - pos) > reach) pos = n - Math.sign(n - pos) * reach;
    if (!jump) onTick?.();
    kick();
    return true;
  }

  // ---------------------------------------------------------------- pointer
  host.addEventListener('pointerdown', (e) => {
    if (e.button || !games.length) return;
    drag = { id: e.pointerId, x: e.clientX, from: pos, moved: false, lx: e.clientX, lt: e.timeStamp, v: 0, box: e.target.closest('.box') };
  });
  window.addEventListener('pointermove', (e) => {
    if (drag && e.pointerId === drag.id) {
      const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) > 7) {
        drag.moved = true;
        try { host.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
        host.classList.add('is-drag');
      }
      if (drag.moved) {
        const step = Math.max(64, D * 2.2);
        const dt = Math.max(1, e.timeStamp - drag.lt);
        drag.v = drag.v * 0.6 + ((e.clientX - drag.lx) / dt) * 0.4;
        drag.lx = e.clientX; drag.lt = e.timeStamp;
        const raw = drag.from - dx / step;
        const max = games.length - 1;
        pos = raw < 0 ? raw * 0.3 : raw > max ? max + (raw - max) * 0.3 : raw;
        const near = clamp(Math.round(pos), 0, max);
        if (near !== target) { target = near; onTick?.(); }
        kick();
      }
    }
  });
  const release = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    host.classList.remove('is-drag');
    if (d.moved) {
      const still = e.timeStamp - d.lt > 80;
      const step = Math.max(64, D * 2.2);
      target = clamp(Math.round(pos - (still ? 0 : (d.v * 190) / step)), 0, games.length - 1);
      kick();
    } else if (e.type === 'pointerup' && d.box) {
      const i = Number(d.box.dataset.i);
      if (i === target) onPick(games[i], d.box); else go(i);
    }
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);

  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches && !reducedMotion()) {
    host.addEventListener('pointermove', (e) => {
      if (drag?.moved) return;
      const r = host.getBoundingClientRect();
      const nx = (e.clientX - r.left - r.width / 2) / W;
      const ny = (e.clientY - r.top - r.height / 2) / H;
      const on = Math.abs(nx) < 0.75;
      ty = on ? clamp(nx, -0.6, 0.6) * 22 : 0;
      tx = on ? clamp(-ny, -0.6, 0.6) * 14 : 0;
      kick();
    });
    host.addEventListener('pointerleave', () => { tx = 0; ty = 0; kick(); });
  }

  // sideways trackpad scroll moves the shelf; up and down still scrolls the page
  let wheel = 0;
  host.addEventListener('wheel', (e) => {
    const dx = e.shiftKey ? e.deltaY || e.deltaX : e.deltaX;
    if (Math.abs(dx) <= Math.abs(e.shiftKey ? 0 : e.deltaY)) return;
    e.preventDefault();
    wheel += dx;
    const n = Math.trunc(wheel / 60);
    if (n) { wheel -= n * 60; go(target + n); }
  }, { passive: false });

  new ResizeObserver(measure).observe(host);

  return {
    set(list, start = 0) {
      games = list;
      boxes.forEach((el) => el.remove());
      boxes.clear();
      index = -1;
      target = pos = clamp(start, 0, Math.max(0, list.length - 1));
      measure();
      if (games.length) draw();
    },
    go,
    step: (n) => go(target + n),
    pick: () => { const el = boxes.get(target); if (el && games[target]) onPick(games[target], el); },
    current: () => games[target] || null,
    box: () => boxes.get(target) || null,
    each: (fn) => boxes.forEach((el, i) => fn(el, games[i])),
    indexOf: (id) => games.findIndex((g) => g.id === id),
  };
}
