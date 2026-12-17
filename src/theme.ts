import { KINDS, type Kind } from './model';
import { type Pet, PET_IDS } from './pets';

// 利用者が選ぶのは色の系統ひとつ。進むほど濃くなる4色（決める→応募→面接→結果）を系統ごとに決めてある。
// 足りない濃淡は OKLCH で計算し、文字の読みやすさ（4.5:1）を守る。
export type Palette = { base: string } & Record<Kind, string>;
export const TONES = ['base', ...KINDS] as const;
export type Color = 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple' | 'gray';

export const FAMILIES: Record<Color, { name: string; palette: Palette }> = {
  red: { name: '赤', palette: { base: '#dd6b63', decide: '#f4c9bd', applied: '#ee9f91', interview: '#d5605f', result: '#9c3f4c' } },
  orange: { name: 'オレンジ', palette: { base: '#ec9450', decide: '#f9d9b3', applied: '#f4b577', interview: '#e58041', result: '#ad5429' } },
  yellow: { name: '黄', palette: { base: '#ebc04a', decide: '#f8e8ad', applied: '#f2d26c', interview: '#dda730', result: '#a3741f' } },
  green: { name: '緑', palette: { base: '#6bab74', decide: '#d3e5c0', applied: '#a2cd8e', interview: '#58a07a', result: '#31705f' } },
  blue: { name: '青', palette: { base: '#5f9ad3', decide: '#cbdff0', applied: '#95c1e5', interview: '#5287c8', result: '#365a98' } },
  purple: { name: '紫', palette: { base: '#9a84cd', decide: '#dfd6ef', applied: '#bbaae0', interview: '#8a6fc3', result: '#614a95' } },
  gray: { name: '灰', palette: { base: '#8b9093', decide: '#dcdcd9', applied: '#b6b9ba', interview: '#7e8589', result: '#4f565b' } },
};
export const COLORS = Object.keys(FAMILIES) as Color[];

/** 利用者が選んだ見た目：色の系統と、いっしょに歩く相棒 */
export type Theme = { color: Color; pet: Pet };
export const DEFAULT_THEME: Theme = { color: 'green', pet: 'cat' };
export function normalizeTheme(x: unknown): Theme {
  // 相棒を選べるようになる前は、色の名前だけを保存していた
  const o = (typeof x === 'string' ? { color: x } : x && typeof x === 'object' ? x : {}) as Partial<Theme>;
  return {
    color: COLORS.includes(o.color as Color) ? o.color! : DEFAULT_THEME.color,
    pet: PET_IDS.includes(o.pet as Pet) ? o.pet! : DEFAULT_THEME.pet,
  };
}

type Lab = [number, number, number];
const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gam = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const rgbOf = (hex: string) => [1, 3, 5].map(i => lin(parseInt(hex.slice(i, i + 2), 16) / 255));

function toLab(hex: string): Lab {
  const [r, g, b] = rgbOf(hex);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function toHex([L, a, b]: Lab): string {
  // 画面に出せない色は、色みだけを弱めて収める
  for (let k = 1; ; k -= 0.05) {
    const A = a * Math.max(k, 0), B = b * Math.max(k, 0);
    const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
    const c = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
    if (k <= 0 || c.every(v => v > -0.002 && v < 1.002)) return '#' + c.map(v => Math.round(Math.min(1, Math.max(0, gam(Math.min(1, Math.max(0, v))))) * 255).toString(16).padStart(2, '0')).join('');
  }
}
export function contrast(a: string, b: string): number {
  const y = (h: string) => { const [r, g, bl] = rgbOf(h); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
  const [p, q] = [y(a), y(b)].sort((m, n) => n - m);
  return (p + 0.05) / (q + 0.05);
}
/** 明るさを変え、warm の分だけ木のような暖色へ寄せる */
function tone(hex: string, dL: number, warm = 0): string {
  const [L, a, b] = toLab(hex);
  return toHex([Math.min(0.985, Math.max(0.16, L + dL)), a * (dL < 0 ? 0.88 : 1) + 0.035 * warm, b * (dL < 0 ? 0.88 : 1) + 0.05 * warm]);
}
/** 絵の輪郭の色。淡い色でも形が見えるように、濃く鮮やかにする */
function outline(hex: string, on: string): string {
  const [L, a, b] = toLab(hex);
  return readable(toHex([Math.max(0.2, L - 0.14), a * 1.35, b * 1.35]), on, 2.2);
}
/** 下地の上で読める濃さになるまで暗くする */
export function readable(hex: string, on: string, min = 4.5): string {
  const [L, a, b] = toLab(hex);
  for (let l = L; l > 0.05; l -= 0.01) { const h = toHex([l, a, b]); if (contrast(h, on) >= min) return h; }
  return '#1a1512';
}
export const inkOn = (hex: string) => { const dark = '#2b211b'; return contrast(dark, hex) >= 4.5 ? dark : contrast('#ffffff', hex) >= 4.5 ? '#ffffff' : '#000000'; };

export function themeVars(t: Palette): Record<string, string> {
  // 背景はどの色でも、やわらかい白で統一する
  const bg = '#fefdfb', sunk = '#f7f5f0', v: Record<string, string> = {
    '--bg': bg, '--surface': '#ffffff', '--sunk': sunk, '--line': '#e9e5dc', '--edge': '#d9d2c5',
    '--ink': '#352d27', '--muted': readable('#7b7067', sunk), '--deep': readable(t.base, sunk),
  };
  for (const k of TONES) {
    v[`--${k}`] = t[k];
    v[`--${k}-side`] = tone(t[k], -0.1, 0.2);
    v[`--${k}-line`] = outline(t[k], bg); // 淡い色でも形が見える濃さ
    v[`--${k}-ink`] = inkOn(t[k]);
  }
  return v;
}
/** ドット絵の枠。角だけが丸い階段になり、下の1列だけ濃い */
function frame(fill: string, under: string, rim = fill): string {
  const r = (x: number, y: number, w: number, h: number, c: string) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5" fill="${c}"/>`;
  // i だけ内側に縮めた十字と、角の1段
  const shape = (i: number, c: string, bottom: number) => r(3.5 + i, 4 + i, 17 - i * 2, bottom - 7.5 - i, c) + r(i, 7 + i, 24 - i * 2, 10 - i * 2, c) + r(7 + i, i, 10 - i * 2, bottom - 4 - i, c) + r(6.5 + i, 6.5 + i, 11 - i * 2, 11 - i * 2, c);
  const s = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24">${r(3.5, 4, 17, 16, under)}${r(7, 14, 10, 10, under)}${shape(0, rim, 24)}${rim === fill ? '' : shape(1, fill, 24)}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
}
export function applyTheme(t: Theme) {
  const v = themeVars(FAMILIES[t.color].palette);
  v['--frame-plain'] = frame(v['--surface'], v['--edge'], v['--line']);
  v['--frame-sunk'] = frame(v['--sunk'], v['--edge'], v['--line']);
  v['--frame-main'] = frame(v['--base'], v['--base-side']);
  v['--frame-danger'] = frame('#b5462f', '#8d3321');
  for (const k in v) document.documentElement.style.setProperty(k, v[k]);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', v['--bg']);
}
