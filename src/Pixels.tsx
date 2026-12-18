import { useMemo, useSyncExternalStore } from 'react';
import type { Kind } from './model';
import { type Pet, PETS } from './pets';
import { distance, type StepMark } from './stats';

// 角の丸いドットで描く絵。すべて文字のマス目から作る。
// 絵の中の文字が色を決め、「.」と空白は何も描かない。

type Cell = [x: number, y: number, c: string];
const cells = (rows: string[], color: Record<string, string>, dx = 0, dy = 0): Cell[] =>
  rows.flatMap((r, y) => [...r].flatMap((ch, x): Cell[] => (color[ch] ? [[x + dx, y + dy, color[ch]]] : [])));

/** 同じ色のドットを1本の線にまとめて描く。1マス = 10、すき間と角の丸みは約束の値。 */
function Dots({ of, gap = 0.7, round = 3 }: { of: Cell[]; gap?: number; round?: number }) {
  const paths = useMemo(() => {
    const by = new Map<string, string[]>();
    const s = 10 - gap, k = s - round * 2, a = `a${round} ${round} 0 0 1`;
    for (const [x, y, c] of of) {
      const d = `M${(x * 10 + gap / 2 + round).toFixed(2)} ${(y * 10 + gap / 2).toFixed(2)}h${k}${a} ${round} ${round}v${k}${a}-${round} ${round}h-${k}${a}-${round}-${round}v-${k}${a} ${round}-${round}z`;
      by.set(c, [...(by.get(c) ?? []), d]);
    }
    return [...by];
  }, [of, gap, round]);
  return <>{paths.map(([c, d]) => <path key={c} d={d.join('')} fill={c} />)}</>;
}

// ---- アイコン（11×11）。# は濃い色、o は明るい色 ----
const ART = {
  home: ['.....#.....', '....#o#....', '...#ooo#...', '..#ooooo#..', '.#ooooooo#.', '##ooooooo##', '.#ooooooo#.', '.#oo###oo#.', '.#oo###oo#.', '.#oo###oo#.', '.#########.'],
  list: ['...........', '.##.######.', '.##.######.', '...........', '...........', '.oo.######.', '.oo.######.', '...........', '...........', '.##.######.', '.##.######.'],
  board: ['...........', '###.###.###', '#o#.#o#.#o#', '#o#.#o#.#o#', '#o#.#o#.###', '#o#.###.ooo', '#o#.ooo.ooo', '#o#.ooo.ooo', '###.ooo.ooo', '...........', '...........'],
  look: ['...........', '.......###.', '.......###.', '.......###.', '....oo.###.', '....oo.###.', '....oo.###.', '.##.oo.###.', '.##.oo.###.', '.##.oo.###.', '...........'],
  color: ['.....#.....', '.....#.....', '....#o#....', '...#ooo#...', '..#ooooo#..', '.#ooooooo#.', '.#o.ooooo#.', '.#o.ooooo#.', '.#oo.oooo#.', '..#ooooo#..', '...#####...'],
  plus: ['...........', '...........', '....###....', '....###....', '..#######..', '..#######..', '..#######..', '....###....', '....###....', '...........', '...........'],
  close: ['...........', '.##.....##.', '.###...###.', '..###.###..', '...#####...', '....###....', '...#####...', '..###.###..', '.###...###.', '.##.....##.', '...........'],
  link: ['...........', '.....#####.', '........##.', '.###...#.#.', '.#....#..#.', '.#...#...#.', '.#..#......', '.#.......#.', '.#.......#.', '.#########.', '...........'],
  tray: ['...........', '..#######..', '..#ooooo#..', '..#o###o#..', '..#ooooo#..', '..#o###o#..', '###ooooo###', '#ooo###ooo#', '#ooooooooo#', '#ooooooooo#', '###########'],
  decide: ['...........', '..#######..', '.#ooooooo#.', '#oooooooo##', '#ooooooo##o', '#oo#ooo##o#', '#oo##o##oo#', '#ooo###ooo#', '.#ooo#ooo#.', '..#######..', '...........'],
  pencil: ['........##.', '.......#oo#', '......#oo##', '.....#oo##.', '....#oo##..', '...#oo##...', '..#oo##....', '.#oo##.....', '.#o##......', '.###.......', '...........'],
  applied: ['...........', '...........', '###########', '##ooooooo##', '#o#ooooo#o#', '#oo#ooo#oo#', '#ooo###ooo#', '#ooooooooo#', '#ooooooooo#', '###########', '...........'],
  interview: ['...........', '.#########.', '#ooooooooo#', '#ooooooooo#', '#oo#o#o#oo#', '#ooooooooo#', '#ooooooooo#', '.####oo###.', '....#o#....', '....##.....', '....#......'],
  result: ['.##........', '.#####.....', '.#ooo####..', '.#oooooo##.', '.#oooooo#..', '.#ooo####..', '.#####.....', '.#.........', '.#.........', '.#.........', '###........'],
} satisfies Record<string, string[]>;
export type IconName = keyof typeof ART;

/** 1色のアイコン。文字と同じ色になる */
export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  const of = useMemo(() => cells(ART[name], { '#': 'currentColor', o: 'color-mix(in srgb, currentColor 32%, transparent)' }), [name]);
  return <svg width={size} height={size} viewBox="0 0 110 110" aria-hidden="true"><Dots of={of} /></svg>;
}

/** 進み方のしるし。決める=チェック、応募=手紙、面接=ふきだし、結果=旗 */
export function KindIcon({ tone, size = 20, off, name }: { tone: Kind; size?: number; off?: boolean; name?: IconName }) {
  const of = useMemo(() => cells(ART[name ?? tone], { '#': `var(--${tone}-line)`, o: `var(--${tone})` }), [tone, name]);
  return <svg width={size} height={size} viewBox="0 0 110 110" aria-hidden="true" className={off ? 'dot-off' : undefined}><Dots of={of} /></svg>;
}

/** 相棒の絵。stage を渡すと全身、なければ顔だけ。px は1マスの大きさ */
export function PetArt({ pet, stage, px }: { pet: Pet; stage?: 0 | 1 | 2; px: number }) {
  const { rows, color } = stage === undefined ? { rows: PETS[pet].face, color: PETS[pet].color } : PETS[pet].stages[stage];
  const of = useMemo(() => cells(rows, color), [rows, color]);
  const w = rows[0].length, h = rows.length;
  return <svg width={w * px} height={h * px} viewBox={`0 0 ${w * 10} ${h * 10}`} aria-hidden="true"><Dots of={of} gap={0.4} /></svg>;
}

/** 通ってきた道を、丸いドットの並びで見せる */
export const Trail = ({ kinds }: { kinds: Kind[] }) => <span className="trail-dots" title="歩いてきた道">{kinds.map((k, i) => <i key={i} style={{ background: `var(--${k})` }} />)}</span>;

/** 割合を10個のドットで見せる。1%でもあれば1つは灯す */
export function Gauge({ value, tone }: { value: number | null; tone: Kind }) {
  const on = value === null ? 0 : value > 0 ? Math.max(1, Math.round(value / 10)) : 0;
  return <span className="gauge" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} style={i < on ? { background: `var(--${tone}-line)` } : undefined} />)}</span>;
}

// ---- 数字（5×7）----
const DIGITS = [
  '.###.#...##...##...##...##...#.###.', '..#...##....#....#....#....#...###.', '.###.#...#....#...#...#...#...#####', '.###.#...#....#..##.....##...#.###.', '...#...##..#.#.#..#.#####...#....#.',
  '######....####.....#....##...#.###.', '.###.#....#....####.#...##...#.###.', '#####....#...#...#...#....#....#...', '.###.#...##...#.###.#...##...#.###.', '.###.#...##...#.####....#....#.###.',
];
export function PixelNumber({ value, height }: { value: number; height: number }) {
  const str = String(value);
  const of = useMemo(() => [...str].flatMap((n, i) => cells(DIGITS[+n].match(/.{5}/g)!, { '#': 'currentColor' }, i * 6)), [str]);
  const w = str.length * 60 - 10;
  return <svg className="pixnum" height={height} width={(height * w) / 70} viewBox={`0 0 ${w} 70`} role="img" aria-label={str}><Dots of={of} gap={0.5} round={3.4} /></svg>;
}

// ---- 歩いていく景色 ----
export const AREA = 36; // ひとつの場所は36歩。歩ききると旗に着く（歩幅は stats.ts の STRIDE）
const PLACES = ['はじまりの草原', '木かげの森', '海の見える道', '坂の町', '星の丘'];
/** 何番目の場所の、何歩目か */
export function whereNow(steps: number) {
  const area = steps ? Math.floor((steps - 1) / AREA) : 0;
  return { area, pos: steps - area * AREA, name: PLACES[area % PLACES.length] };
}

const SPRITE = {
  flower: ['.p.', 'pyp', '.p.', '.s.', 'ss.', '.s.', '.s.'],
  bud: ['p', 's', 's'],
  gate: ['.ffffffffff.', 'ffyyyyyyyyff', 'ffyfyyyyfyff', 'ffyyyyyyyyff', '.ffffffffff.', '.s........s.', '.s........s.', '.s........s.', '.s........s.', '.s........s.'],
  flag: ['sff...', 'sfffff', 'sfffff', 'sff...', 's.....', 's.....', 's.....', 's.....', 's.....', 's.....'],
  cloud: ['...www....', '.wwwwwww..', 'wwwwwwwwww'],
  sun: ['.yyy.', 'yyyyy', 'yyyyy', 'yyyyy', '.yyy.'],
  moon: ['.yyy.', 'yyy..', 'yy...', 'yyy..', '.yyy.'],
  tree: ['..n..', '.nnn.', 'nnnnn', 'nnnnn', '.nnn.', '..t..', '..t..'],
  pine: ['...n...', '..nnn..', '.nnnnn.', '..nnn..', '.nnnnn.', 'nnnnnnn', '...t...'],
  house: ['...n...', '..nnn..', '.nnnnn.', 'nnnnnnn', '.wwwww.', '.w#w#w.', '.wwwww.'],
  tower: ['nnnnn', 'w#w#w', 'wwwww', 'w#w#w', 'wwwww', 'w#w#w', 'wwwww', 'w#w#w', 'wwwww'],
  boat: ['...w...', '...ww..', '...www.', '...w...', 'nnnnnnn', '.nnnnn.'],
  star: ['y'],
  butterfly: ['p.p', 'pyp', 'p.p'],
  bird: ['p...p', '.p.p.', '..p..'],
  balloon: ['.p.', 'ppp', 'ppp', '.p.', '.s.', '.s.'],
};
const W = 90, H = 25, GROUND = 19, GAP = 2, START = 7;
const xAt = (pos: number) => START + pos * GAP;

const DECO = { n: 'var(--mid)', t: 'var(--wood)', w: 'var(--surface)', '#': 'var(--mid)', y: 'var(--shine)' };
const PARTY = ['var(--blush)', 'var(--shine)', 'var(--base)', 'var(--applied)', 'var(--surface)'];
/** 場所ごとに決まった、ばらけた数（0〜1）。描き直しても動かない */
const rnd = (n: number) => Math.abs(Math.sin(n * 127.1 + 11.7) * 43758.5453) % 1;

/**
 * 景色の絵。歩くほどにぎやかになる。
 * 進みぐあい（旗まで12に分けた目盛り p）で、太陽がのぼり、花・木・家が増え、p=9で虹（夜は流れ星）、旗に着くと紙ふぶき。
 * 足もとの小さな花は、次の場所へ行っても増えつづける。marks の at は、この場所での何歩目に着いたか。
 */
export function land(area: number, marks: { kind: StepMark['kind']; at: number }[], pos: number, goal = false): Cell[] {
  const g = new Map<number, string>();
  const dot = (x: number, y: number, c: string) => { if (x >= 0 && x < W && y >= 0 && y < H) g.set(y * W + x, c); };
  type Name = keyof typeof SPRITE;
  const put = (name: Name, x: number, y: number, color: Record<string, string> = DECO) => cells(SPRITE[name], color, x, y).forEach(c => dot(...c));
  const stand = (name: Name, x: number, color: Record<string, string> = DECO) => put(name, x, GROUND - SPRITE[name].length, color);
  const place = area % PLACES.length, sea = place === 2, night = place === 4, seed = area * 97, p = (pos * 12) / AREA;
  /** 目盛り p までに、並びのうちどこまで見せるか */
  const some = <T,>(all: T[], from: number, to: number) => all.slice(0, Math.max(0, Math.ceil((all.length * (p - from + 1)) / (to - from + 1))));

  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) dot(x, y, 'var(--sky)');

  // 空。丘より先に描いて、丘のうしろからのぼるように見せる
  if (night) for (const [x, y] of some([[39, 2], [13, 7], [56, 3], [5, 3], [30, 5], [83, 5], [21, 2], [63, 8], [47, 7], [73, 9], [9, 10], [35, 9], [52, 10], [68, 2], [26, 8], [87, 9]], 0, 10)) put('star', x, y);
  if (p >= 9) {
    if (night) for (let i = 0; i < 9; i++) dot(26 + i, 8 - Math.floor(i / 2), i > 6 ? 'var(--surface)' : 'var(--shine)');
    else for (let y = 0; y < GROUND; y++) for (let x = 12; x < 50; x++) {
      const r = Math.round(Math.hypot(x - 30, y - GROUND));
      if (r >= 14 && r <= 16) dot(x, y, ['var(--applied)', 'var(--shine)', 'var(--blush)'][r - 14]);
    }
  }
  if (pos) put(night ? 'moon' : 'sun', Math.round(27 + p * 4.2), Math.max(1, Math.round(14 - p * 1.7)));
  if (!night) for (const [x, y] of some([[9, 3], [55, 4], [33, 1]], 0, 5)) put('cloud', x + ((area * 5) % 9), y);

  for (let x = 0; x < W; x++) {
    if (sea) { for (let y = 11; y < GROUND; y++) dot(x, y, (x + y * 5) % 13 < 3 && y % 2 ? 'var(--sky)' : 'var(--far)'); continue; }
    const far = 6 + 2.8 * Math.sin(x * 0.11 + area * 2.1) + 1.4 * Math.sin(x * 0.27 + area), near = 2.6 + 1.5 * Math.sin(x * 0.16 + area * 1.3 + 2);
    for (let y = Math.round(GROUND - far); y < GROUND; y++) dot(x, y, 'var(--far)');
    for (let y = Math.round(GROUND - near); y < GROUND; y++) dot(x, y, 'var(--near)');
  }

  // 丘や波間の小さな花（海ではきらめき）
  const wild = Math.min(56, Math.floor(p * 3) + area * 8);
  for (let i = 0; i < wild; i++) dot(Math.floor(rnd(i + seed) * W), GROUND - 1 - Math.floor(rnd(i + seed + 500) * (sea ? 7 : 4)), sea ? ['var(--surface)', 'var(--shine)'][i % 2] : PARTY[[0, 1, 4][i % 3]]);

  const things: [Name, number][] = [
    [['tree', 59], ['tree', 23], ['pine', 40]],
    [['tree', 44], ['pine', 25], ['pine', 67], ['tree', 14], ['tree', 56], ['pine', 33], ['pine', 1]],
    [],
    [['house', 40], ['house', 15], ['tower', 52], ['house', 65], ['tower', 26]],
    [['pine', 49], ['pine', 18], ['tree', 63]],
  ][place] as [Name, number][];
  for (const [name, x] of some(things, 1, 8)) stand(name, x);
  if (sea) for (const [x, y] of some([[26, 9], [60, 11], [44, 10]], 1, 7)) put('boat', x, y);

  // 道。歩いたところは色がつく
  for (let x = 0; x < W; x++) {
    dot(x, GROUND, 'var(--grass)');
    for (let y = GROUND + 1; y < H; y++) dot(x, y, 'var(--soil)');
  }
  for (let i = 0; i <= 12; i++) for (let dx = -2; dx <= 1; dx++) for (const y of [21, 22]) dot(xAt(i * 3) + dx, y, i * 3 <= pos ? 'var(--base)' : 'var(--surface)');
  // 場所の終わりには旗。内定が出たら、ゴールの門
  if (goal) stand('gate', xAt(AREA) - 4, { s: 'var(--wood)', f: 'var(--base)', y: 'var(--shine)' });
  else stand('flag', xAt(AREA) + 5, { s: 'var(--wood)', f: 'var(--base)' });
  // 通ったあとに咲く花。色は、その一歩が何だったか。振り分けは小さなつぼみ
  const petal = (k: StepMark['kind']) => (k === 'decide' ? 'var(--surface)' : k === 'applied' ? 'var(--applied-line)' : `var(--${k})`);
  for (const m of marks) if (m.kind === 'decide') stand('bud', xAt(m.at) - 1, { p: petal('decide'), s: 'var(--stem)' });
  marks.filter(m => m.kind !== 'decide').forEach(m => stand('flower', xAt(m.at) - 2, { p: petal(m.kind), y: 'var(--shine)', s: 'var(--stem)' }));
  if (pos === AREA || goal) for (let i = 0; i < (goal ? 110 : 70); i++) dot(Math.floor(rnd(i + seed + 900) * W), Math.floor(rnd(i + seed + 1300) * 12), PARTY[i % 4]);
  return [...g].map(([k, c]) => [k % W, Math.floor(k / W), c]);
}

/** 遊びにくる生きもの。目盛り4でちょうちょ、7で小鳥、旗に着くと風船。相棒の少し先にいる */
export function visitors(area: number, pos: number): { key: string; of: Cell[] }[] {
  const p = (pos * 12) / AREA, x = xAt(pos), night = area % PLACES.length === 4, fly = { p: 'var(--blush)', y: 'var(--wood)' }, out: { key: string; of: Cell[] }[] = [];
  const add = (name: 'butterfly' | 'bird' | 'balloon', dx: number, y: number, color: Record<string, string>) => out.push({ key: name + dx, of: cells(SPRITE[name], color, p > 9 ? x - Math.abs(dx) - 6 : x + dx, y) });
  if (p >= 4) add('butterfly', 10, 11, fly);
  if (p >= 8) add('butterfly', 21, 9, { ...fly, p: 'var(--surface)' });
  if (p >= 7 && !night) { add('bird', 14, 5, { p: 'var(--wood)' }); if (p >= 10) add('bird', 22, 3, { p: 'var(--wood)' }); }
  if (pos === AREA) { add('balloon', 5, 2, { p: 'var(--blush)', s: 'var(--wood)' }); add('balloon', 30, 4, { p: 'var(--base)', s: 'var(--wood)' }); }
  return out;
}

const small = typeof matchMedia === 'function' ? matchMedia('(max-width: 760px)') : null;
const useSmall = () => useSyncExternalStore(f => { small?.addEventListener('change', f); return () => small?.removeEventListener('change', f); }, () => !!small?.matches);

export function Walk({ steps, pet, stage, goal }: { steps: StepMark[]; pet: Pet; stage: 0 | 1 | 2; goal: boolean }) {
  const total = distance(steps), { area, pos, name } = whereNow(total);
  // この場所で咲いた花。着いた歩数が、この場所の中に入るもの
  let end = 0;
  const here = steps.map(s => ({ kind: s.kind, at: (end += s.size) - area * AREA })).filter(m => m.at > 0);
  const key = here.map(m => m.kind + m.at).join();
  // ゴールでは、門の前まで歩いた姿を見せる
  const at = goal ? AREA : pos;
  const ground = useMemo(() => land(area, here, at, goal), [area, key, at, goal]);
  const guests = useMemo(() => visitors(area, at), [area, at]);
  const { rows, color, label } = PETS[pet].stages[stage];
  const friend = useMemo(() => cells(rows, color), [rows, color]);
  const x = xAt(at) - Math.ceil(rows[0].length / 2) - (goal ? 9 : 0);
  // スマホでは、相棒のまわりだけを大きく見せる
  const view = useSmall() ? 46 : W, left = Math.min(W - view, Math.max(0, x - 16));
  return (
    <svg className="walk" viewBox={`${left * 10} 0 ${view * 10} ${H * 10}`} role="img" aria-label={goal ? `${PETS[pet].name}（${label}）が、ゴールの門に着きました` : `${PETS[pet].name}（${label}）が、${name}を${AREA}歩のうち${pos}歩まで進みました`}>
      <Dots of={ground} />
      {guests.map((v, i) => <g key={v.key} className="guest" style={{ animationDelay: `${i * -0.7}s` }}><Dots of={v.of} /></g>)}
      <g transform={`translate(${x * 10} ${(GROUND - rows.length) * 10})`}><g key={total} className={pos ? 'arrive' : undefined}><Dots of={friend} gap={0.4} /></g></g>
    </svg>
  );
}
