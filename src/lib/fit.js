// Sets a title as a block: every line is stretched along the font's width axis until it
// spans the full measure, and the number of lines is whichever makes the letters tallest.
// "Full" is drawn so that 1em is exactly the height of a capital.
const STOPS = [25, 50, 75, 100, 125, 151];
const cache = new Map();
let probe = null;

function widths(text) {
  if (cache.has(text)) return cache.get(text);
  if (!probe) {
    probe = document.createElement('span');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;white-space:pre;font:900 100px Full;letter-spacing:0';
    document.body.appendChild(probe);
  }
  probe.textContent = text;
  const w = STOPS.map((s) => { probe.style.fontStretch = `${s}%`; return probe.getBoundingClientRect().width / 100; });
  cache.set(text, w);
  return w;
}

// The stretch at which `text`, set `cap` px tall, is `width` px wide.
function stretchFor(text, cap, width) {
  const w = widths(text);
  const want = width / cap;
  if (want <= w[0]) return STOPS[0];
  for (let i = 1; i < w.length; i += 1) {
    if (want <= w[i]) return STOPS[i - 1] + ((want - w[i - 1]) / (w[i] - w[i - 1])) * (STOPS[i] - STOPS[i - 1]);
  }
  return STOPS[STOPS.length - 1];
}

function split(words, n) {
  if (n === 1) return [words.join(' ')];
  // smallest possible longest line
  let best = null;
  const walk = (from, left, lines) => {
    if (left === 1) {
      const all = [...lines, words.slice(from).join(' ')];
      const longest = Math.max(...all.map((l) => widths(l)[0]));
      if (!best || longest < best.longest) best = { longest, all };
      return;
    }
    for (let i = from + 1; i <= words.length - left + 1; i += 1) walk(i, left - 1, [...lines, words.slice(from, i).join(' ')]);
  };
  walk(0, n, []);
  return best.all;
}

export function layoutTitle(text, { width, height, maxLines = 3, gap = 0.16, maxCap = Infinity }) {
  const words = String(text).toUpperCase().split(/\s+/).filter(Boolean).slice(0, 14);
  let best = null;
  for (let n = 1; n <= Math.min(maxLines, words.length); n += 1) {
    const lines = split(words, n);
    const cap = Math.min(maxCap, height / (n + (n - 1) * gap), ...lines.map((l) => width / widths(l)[0]));
    if (!best || cap > best.cap * 1.12) best = { cap, lines };
  }
  if (!best) return { cap: 0, lines: [] };
  return {
    cap: best.cap,
    gap: best.cap * gap,
    lines: best.lines.map((t) => ({ text: t, stretch: stretchFor(t, best.cap, width * 0.998) })),
  };
}

export function setTitle(el, text, opts) {
  const { cap, gap, lines } = layoutTitle(text, opts);
  el.style.setProperty('--cap', `${cap.toFixed(2)}px`);
  el.style.setProperty('--gap', `${(gap || 0).toFixed(2)}px`);
  el.replaceChildren(...lines.map((l) => {
    const row = document.createElement('span');
    row.className = 'fl';
    const inner = document.createElement('span');
    inner.className = 'fi';
    inner.style.fontStretch = `${l.stretch.toFixed(2)}%`;
    inner.textContent = l.text;
    row.append(inner);
    return row;
  }));
  return [...el.querySelectorAll('.fi')];
}

export const fontReady = () => Promise.race([
  document.fonts.load('900 40px Full', 'ABC').catch(() => {}),
  new Promise((r) => { setTimeout(r, 1500); }),
]);
