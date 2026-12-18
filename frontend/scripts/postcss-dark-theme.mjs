// Dark theme for the whole website, made from the light colours at build time.
//
// How it works (read this before changing colours):
// - Light mode is exactly what the CSS files say. Nothing changes there.
// - Every colour in a CSS file is wrapped as var(--dk-<role>-<colour>, <colour>).
//   In light mode that variable does not exist, so the original colour is used.
// - When <html data-theme="dark">, the variable is defined with a dark-mode colour.
//   The role says how the colour is used, because the same plum is a button
//   background in one place and heading text in another:
//     bg = backgrounds and fills, t = text and icons, l = borders and lines, s = shadows.
// - Colour variables (--plum, --ivory, --journey-line ...) get role versions too:
//   background:var(--plum) reads var(--plum-dk-bg, var(--plum)) and the dark
//   version of --plum-dk-bg is written next to the place --plum is defined.
// - Rules for parts that are already dark (hero "night" look, footer) are left alone.
// - To fine-tune one colour in dark mode, add it to OVERRIDES below.
//
// The base dark palette (page, cards, text) and the switch logic live in src/theme/.

const OVERRIDES = {
  // Page and card backgrounds: plum-tinted dark, never pure black.
  bg: {
    '#faf5ed': '#1d1519', '#fbf8f2': '#1d1519', '#f6f1ea': '#1d1519', '#fffdfa': '#261c21',
    '#ffffff': '#2a1f25', '#fffdf8': '#2a1f25', '#fffdf9': '#2a1f25',
    // Brand colours stay recognisable as buttons and badges.
    '#633b46': '#7a4a59', '#4e2c37': '#633b46', '#743b3b': '#7a4a59', '#582d2d': '#8a5566',
    '#c5a16b': '#a8854f', '#a2b09a': '#56654f', '#e9bdaf': '#6e4a42',
  },
  t: {
    // Deep plum headings become a soft rose so they read well on dark.
    '#633b46': '#e8c6cf', '#5a3532': '#ecccd2', '#663b36': '#ecccd2', '#743b3b': '#e8c0c6',
    '#463b37': '#e9ded6', '#50352e': '#e6d9d1', '#40332d': '#e9ded6', '#2f2428': '#efe5de',
    '#c5a16b': '#d8b67f',
  },
  l: {},
  s: {},
};

const ROLES = ['bg', 't', 'l', 's'];
// Parts that are already dark in Day mode (hero night look, the plum footer) keep their colours.
const SKIP_SELECTOR = /hero-night|is-night|\.gs-ft|\[data-theme/;

// ---------- colour maths (sRGB <-> OKLCH) ----------
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLin = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
function rgbToOklch([r, g, b]) {
  [r, g, b] = [r, g, b].map((v) => toLin(v / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, B), ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360];
}
function oklchToRgb([L, C, h]) {
  for (let c = C; c >= 0; c -= 0.004) {
    const A = c * Math.cos((h * Math.PI) / 180), B = c * Math.sin((h * Math.PI) / 180);
    const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
    const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
    const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
    const rgb = [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ].map(fromLin);
    if (rgb.every((v) => v >= -0.001 && v <= 1.001) || c < 0.004) return rgb.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255));
  }
  return [0, 0, 0];
}
const hex2 = (n) => n.toString(16).padStart(2, '0');

// ---------- the light -> dark rules ----------
const PLUM_HUE = 355;
function darkColor(role, rgb, a) {
  const key = '#' + rgb.map(hex2).join('');
  const fixed = OVERRIDES[role]?.[key];
  if (fixed) return fixed + (a < 1 ? hex2(Math.round(a * 255)) : '');
  let [L, C, h] = rgbToOklch(rgb);
  // Faint white veils and hairlines are drawn on dark panels already (sidebar, footer): keep them.
  if ((role === 'bg' || role === 'l') && L > 0.97 && a <= 0.22) return null;
  if (role === 's' && L > 0.9 && a >= 0.5) role = 'bg'; // solid white rings drawn with box-shadow are surfaces
  if (role === 's') {
    // Soft coloured glows stay; ordinary shadows become deeper black shadows.
    if (C > 0.06 && L > 0.5) return null;
    return '#000000' + hex2(Math.round(Math.min(0.6, a * 1.8) * 255));
  }
  if (role === 'bg') {
    if (L >= 0.9) { const n = C < 0.014; L = 0.205 + (L - 0.9) * 0.75; C = n ? 0.016 : Math.min(C * 1.5, 0.045); if (n) h = PLUM_HUE; }
    else if (L >= 0.75) { L = 0.235 + (0.9 - L) * 0.35; C = Math.min(C, 0.09) * 0.6; }
    else if (L >= 0.45) { L = 0.36 + (L - 0.45) * 0.35; C = Math.min(C, 0.12) * 0.85; }
    else if (L < 0.22) { L = 0.22; }
  } else if (role === 't') {
    if (L < 0.6) { L = 0.93 - L * 0.28; C = Math.min(C, 0.06); }
    else if (L < 0.8 && C < 0.03) { L = 0.8; } // grey helper text gets a little lighter
  } else if (role === 'l') {
    if (L >= 0.75) { L = 0.34 + (0.97 - L) * 0.25; C = Math.min(C, 0.04); if (C < 0.015) { h = PLUM_HUE; C = 0.02; } }
    else if (L < 0.6) { L = 0.78 - L * 0.3; C = Math.min(C, 0.07); }
  }
  return '#' + oklchToRgb([L, C, h]).map(hex2).join('') + (a < 1 ? hex2(Math.round(a * 255)) : '');
}

// ---------- parsing ----------
const COLOR_RE = /#[0-9a-fA-F]{3,8}\b|rgba?\([^()]*\)|\b(?:white|black)\b/g;
function parseColor(str) {
  const s = str.toLowerCase();
  if (s === 'white') return [[255, 255, 255], 1];
  if (s === 'black') return [[0, 0, 0], 1];
  if (s[0] === '#') {
    let h = s.slice(1);
    if (![3, 4, 6, 8].includes(h.length)) return null;
    if (h.length <= 4) h = [...h].map((c) => c + c).join('');
    const n = h.match(/../g).map((x) => parseInt(x, 16));
    return [n.slice(0, 3), n.length === 4 ? n[3] / 255 : 1];
  }
  const parts = s.replace(/^rgba?\(|\)$/g, '').split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3) return null;
  const num = (p, max) => (p.endsWith('%') ? (parseFloat(p) / 100) * max : parseFloat(p));
  const rgb = parts.slice(0, 3).map((p) => Math.round(num(p, 255)));
  if (rgb.some((v) => Number.isNaN(v))) return null;
  const a = parts[3] === undefined ? 1 : num(parts[3], 1);
  return [rgb, Number.isNaN(a) ? 1 : a];
}

function roleOf(prop) {
  const p = prop.toLowerCase();
  if (/shadow/.test(p)) return 's';
  if (p === 'filter' || p === 'backdrop-filter') return 's';
  if (/^background|^border-image/.test(p)) return 'bg';
  if (/^border|^outline|^column-rule|^text-decoration|^text-emphasis/.test(p)) return 'l';
  if (p === 'color' || /caret-color|accent-color|-webkit-text-fill-color|-webkit-text-stroke/.test(p)) return 't';
  if (p === 'fill' || p === 'stroke' || p === 'stop-color' || p === 'flood-color') return 'auto';
  return null;
}
const autoRole = (rgb) => (rgbToOklch(rgb)[0] >= 0.7 ? 'bg' : 't');

// Replace colours outside url(...) using fn(match) -> replacement.
function mapColors(value, fn) {
  return value.split(/(url\([^)]*\))/).map((part, i) => (i % 2 ? part : part.replace(COLOR_RE, fn))).join('');
}
// var(--x) -> var(--x--role, var(--x)), keeping any fallback.
function mapVars(value, role) {
  let out = '', i = 0;
  while (i < value.length) {
    const j = value.indexOf('var(--', i);
    if (j < 0) { out += value.slice(i); break; }
    out += value.slice(i, j);
    let depth = 0, k = j + 3;
    for (; k < value.length; k++) { if (value[k] === '(') depth++; else if (value[k] === ')' && --depth === 0) break; }
    const inner = value.slice(j + 4, k);
    const name = inner.match(/^--[\w-]+/)[0];
    if (/^--dk-|-dk-(bg|t|l|s)$/.test(name)) out += value.slice(j, k + 1);
    else out += `var(${name}-dk-${role},var(${mapVars(inner, role)}))`;
    i = k + 1;
  }
  return out;
}

function darkScope(selector) {
  return selector.split(',').map((s) => {
    s = s.trim();
    if (/^(:root|html)\b/.test(s)) return s.replace(/^(:root|html)/, '$1[data-theme="dark"]');
    return `:root[data-theme="dark"] ${s}`;
  }).join(',');
}

export default function darkTheme() {
  return {
    postcssPlugin: 'garbh-dark-theme',
    Once(root, { Rule, Declaration }) {
      if (root.source?.input?.file && /node_modules/.test(root.source.input.file)) return;
      const tokens = new Map();
      const scoped = new Map(); // dark selector -> [decls]
      root.walkDecls((decl) => {
        const rule = decl.parent;
        if (rule?.type !== 'rule') return;
        if (rule.parent?.type === 'atrule' && /keyframes/i.test(rule.parent.name)) { /* keyframe steps: use their property roles */ }
        else if (SKIP_SELECTOR.test(rule.selector)) return;
        const prop = decl.prop;
        if (prop.startsWith('--')) {
          if (/^--dk-|-dk-(bg|t|l|s)$/.test(prop)) return;
          if (!COLOR_RE.test(decl.value) && !decl.value.includes('var(--')) { COLOR_RE.lastIndex = 0; return; }
          COLOR_RE.lastIndex = 0;
          for (const role of ROLES) {
            let changed = false;
            const v = mapVars(mapColors(decl.value, (m) => {
              const c = parseColor(m); if (!c) return m;
              const d = darkColor(role, ...c); if (!d) return m;
              changed = true; return d;
            }), role);
            if (!changed && v === decl.value) continue;
            const sel = rule.parent?.type === 'atrule' && /keyframes/i.test(rule.parent.name) ? null : darkScope(rule.selector);
            if (!sel) continue;
            const key = (rule.parent?.type === 'atrule' ? `@${rule.parent.name} ${rule.parent.params}|` : '|') + sel;
            if (!scoped.has(key)) scoped.set(key, { at: rule.parent?.type === 'atrule' ? rule.parent : null, sel, decls: [] });
            scoped.get(key).decls.push([`${prop}-dk-${role}`, v]);
          }
          return;
        }
        let role = roleOf(prop);
        if (!role) return;
        let v = mapColors(decl.value, (m) => {
          const c = parseColor(m); if (!c) return m;
          const r = role === 'auto' ? autoRole(c[0]) : role;
          const d = darkColor(r, ...c); if (!d) return m;
          const name = `--dk-${r}-${c[0].map(hex2).join('')}${c[1] < 1 ? hex2(Math.round(c[1] * 255)) : ''}`;
          tokens.set(name, d);
          return `var(${name},${m})`;
        });
        if (v.includes('var(--') ) v = mapVars(v, role === 'auto' ? 't' : role);
        decl.value = v;
      });
      for (const { at, sel, decls } of scoped.values()) {
        const r = new Rule({ selector: sel });
        for (const [prop, value] of decls) r.append(new Declaration({ prop, value }));
        if (at) { const copy = at.clone({ nodes: [] }); copy.append(r); root.append(copy); } else root.append(r);
      }
      if (tokens.size) {
        const r = new Rule({ selector: ':root[data-theme="dark"]' });
        for (const [prop, value] of tokens) r.append(new Declaration({ prop, value }));
        // After any @charset/@import, which must stay first in the file.
        let last = null;
        root.each((node) => { if (node.type === 'atrule' && /^(charset|import)$/i.test(node.name)) last = node; });
        if (last) last.after(r); else root.prepend(r);
      }
    },
  };
}
darkTheme.postcss = true;
