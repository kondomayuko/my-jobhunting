// いっしょに歩く相棒。歩数に合わせて3段階に育つ。絵はすべて文字のマス目から描く。
// # 輪郭、f 毛、p ほっぺ、e 耳や羽、d 背中や黒いところ、w 白、k くちばしや足、r とさか、B と o はスカーフ（利用者の色）

export const PET_IDS = ['cat', 'dog', 'rabbit', 'hamster', 'bear', 'panda', 'bird', 'penguin'] as const;
export type Pet = (typeof PET_IDS)[number];

type Colors = Record<string, string>;
export type Stage = { label: string; rows: string[]; color: Colors };
type Animal = { name: string; color: Colors; face: string[]; stages: [Stage, Stage, Stage] };

/** この歩数になると次の段階に育つ */
export const GROW_AT = [0, 15, 60] as const;
export const growth = (steps: number): 0 | 1 | 2 => (steps >= GROW_AT[2] ? 2 : steps >= GROW_AT[1] ? 1 : 0);

const LINE = '#6a5142', BLUSH = '#f2b8a6', SCARF = { B: 'var(--base)', o: 'var(--base)' };
const TAIL = ['.ooooooooo.', '..oo.......'];
const WRAP = ['..BBBBB..', '.BBBBBBB.', '..BBBBB..']; // 赤ちゃんのおくるみ
const EGG = ['...###...', '..#fff#..', '.#fffff#.', '.#ffeff#.', '#fffffff#', '#BBBBBBB#', '#fefffff#', '#ffffeff#', '.#fffff#.', '..#####..'];

/** こどもと大人は頭が同じで、体の長さが違う */
function furry(name: string, c: Colors, face: string[], baby: string[], head: string[], child: string[], adult: string[]): Animal {
  const color = { ...SCARF, '#': LINE, p: BLUSH, ...c };
  return {
    name, color, face: [...face, ...TAIL],
    stages: [
      { label: '赤ちゃん', rows: [...baby, ...WRAP], color },
      { label: 'こども', rows: [...head, ...child], color },
      { label: 'おとな', rows: [...head, ...adult], color },
    ],
  };
}

const chick: Colors = { ...SCARF, '#': LINE, f: '#ffe08a', p: '#f5a98c', e: '#f2c65c', k: '#e98f45' };
const penguin: Colors = { ...SCARF, '#': '#46505f', d: '#75859a', f: '#fffdf8', w: '#fffdf8', p: BLUSH, k: '#eda24f' };
const PENGUIN_HEAD = ['....#####....', '...#ddddd#...', '..#ddddddd#..', '..#dwwdwwd#..', '..#w#wkw#w#..', '..#pwkkkwp#..'];

export const PETS: Record<Pet, Animal> = {
  cat: furry('猫', { f: '#fff8ec' },
    ['.#.......#.', '#f#.....#f#', '#ff#####ff#', '#fffffffff#', '#ff#fff#ff#', '#ff#fff#ff#', '#pfff#fffp#', '#fffffffff#', '.#########.'],
    ['.#.....#.', '#f#####f#', '#fffffff#', '#f#fff#f#', '#pff#ffp#'],
    ['....#.....#..', '...#f#...#f#.', '...#ff###ff#.', '...#fffffff#.', '...#ff#ff#f#.', '...#pfffffp#.'],
    ['.#..BBBBBBB..', '#f##fBBffff#.', '#f#ffffffff#.', '#ffffffffff#.', '.#fff##ffff#.', '..###..####..'],
    ['....BBBBBBB..', '....#fBBff#..', '#...#fBfff#..', '##.#fffffff#.', '#f##fffffff#.', '#f#ffffffff#.', '.##ffffffff#.', '...#ff##fff#.', '...###..####.']),
  dog: furry('犬', { f: '#fff3dd', e: '#c98f5e' },
    ['..#######..', '##fffffff##', '#eefffffee#', '#ee#fff#ee#', '#ee#fff#ee#', '#eeff#ffee#', '.#pfffffp#.', '..#fffff#..', '..#######..'],
    ['..#####..', '##fffff##', '#efffffe#', '#e#fff#e#', '#epf#fpe#'],
    ['...#######...', '.##fffffff##.', '#eefffffffee#', '#eef#fff#fee#', '#eefff#fffee#', '.##pfffffp##.'],
    ['...BBBBBBB...', '.#.#fBBfff#..', '#f##ffffff#..', '.#fffffffff#.', '..###..####..'],
    ['...BBBBBBB...', '...#fBBff#...', '.#.#fBfff#...', '#f##ffffff#..', '#f#fffffff#..', '.##fffffff#..', '..#ff##fff#..', '..###..####..']),
  rabbit: furry('うさぎ', { f: '#fffdf8', p: '#f6bfb4' },
    ['..##...##..', '.#f#...#f#.', '.#p#...#p#.', '.#p#####p#.', '.#fffffff#.', '.#f#fff#f#.', '.#pff#ffp#.', '.#fffffff#.', '..#######..'],
    ['..#...#..', '.#p#.#p#.', '.#f###f#.', '#fffffff#', '#f#fff#f#', '#pff#ffp#'],
    ['....##..##...', '...#f#..#f#..', '...#p#..#p#..', '...#p####p#..', '...#ffffff#..', '...#f#ff#f#..', '...#pffffp#..'],
    ['....BBBBBB...', '.##.#fBBff#..', '#ff#ffffff#..', '.##ffffffff#.', '...###..###..'],
    ['....BBBBBB...', '....#fBBf#...', '....#fBff#...', '...#ffffff#..', '.###ffffff#..', '#fffffffff#..', '.##ff##fff#..', '...##..####..']),
  hamster: furry('ハムスター', { f: '#fffaf0', e: '#e9b472', p: '#f4b3a2' },
    ['.##.....##.', '#pe#####ep#', '#eeefffeee#', '#eefffffee#', '#ee#fff#ee#', '#pfff#fffp#', '#ppfffffpp#', '.#fffffff#.', '..#######..'],
    ['.#.....#.', '#e#####e#', '#eefffee#', '#e#fff#e#', '#ppf#fpp#'],
    ['..##.....##..', '.#pe#####ep#.', '.#eeefffeee#.', '#eeefffffeee#', '#ee#fffff#ee#', '#pffff#ffffp#', '#ppfffffffpp#'],
    ['..BBBBBBBBB..', '.#effBBfffe#.', '.#efffffffe#.', '..#fffffff#..', '...##...##...'],
    ['..BBBBBBBBB..', '..#ffBBfff#..', '.#eefBfffee#.', '#eefffffffee#', '#eefffffffee#', '.#efffffffe#.', '..#fffffff#..', '...##...##...']),
  bear: furry('くま', { '#': '#5d4436', f: '#cfa27a', p: '#eba58f', w: '#fff3e2' },
    ['.##.....##.', '#ff#####ff#', '#fffffffff#', '.#fffffff#.', '.#f#fff#f#.', '.#ffw#wff#.', '.#pfwwwfp#.', '.#fffffff#.', '..#######..'],
    ['.##...##.', '#ff###ff#', '#fffffff#', '#f#fff#f#', '#pfw#wfp#'],
    ['..##.....##..', '.#ff#####ff#.', '.#fffffffff#.', '..#fffffff#..', '..#f#fff#f#..', '..#ffw#wff#..', '..#pfwwwfp#..'],
    ['...BBBBBBB...', '..#ffBBfff#..', '.#fffffffff#.', '.#fffffffff#.', '..###...###..'],
    ['...BBBBBBB...', '..#ffBBfff#..', '.#fffBfffff#.', '.#fffffffff#.', '.#ffwwwwwff#.', '.#ffwwwwwff#.', '.#fff###fff#.', '..###...###..']),
  panda: furry('パンダ', { '#': '#4d4a50', d: '#6b6770', f: '#fffdf8', w: '#fffdf8' },
    ['.##.....##.', '#dd#####dd#', '.#fffffff#.', '.#ddfffdd#.', '.#dwfffwd#.', '.#ddf#fdd#.', '.#pfffffp#.', '.#fffffff#.', '..#######..'],
    ['.##...##.', '#d#####d#', '#fffffff#', '#dwfffwd#', '#pdf#fdp#'],
    ['..##.....##..', '.#dd#####dd#.', '.##fffffff##.', '..#ddfffdd#..', '..#dwfffwd#..', '..#ddf#fdd#..', '..#pfffffp#..'],
    ['...BBBBBBB...', '..#ddBBddd#..', '.#ddfffffdd#.', '.#dfffffffd#.', '..###...###..'],
    ['...BBBBBBB...', '..#ddBBddd#..', '.#dddBddddd#.', '.#ddfffffdd#.', '.#dfffffffd#.', '.#fffffffff#.', '.#ddd###ddd#.', '..###...###..']),
  bird: {
    name: 'とり', color: chick,
    face: ['.....#.....', '....###....', '..##fff##..', '.#fffffff#.', '.#f#fff#f#.', '.#fffkfff#.', '.#pfkkkfp#.', '.#fffffff#.', '..#######..', ...TAIL],
    stages: [
      { label: 'たまご', rows: EGG, color: { ...chick, f: '#fff8ea', e: '#f0d9b5' } },
      {
        label: 'ひよこ', color: chick,
        rows: [
          '......##.....', '.....####....', '....#ffff#...', '...#ffffff#..', '...#f#ff#f#..', '...#pfkkfp#..',
          '....BBBBBB...', '.##.#fBBff#..', '#ff#ffffff#..', '.#ffeeeffff#.', '..#########..', '....kk.kk....',
        ],
      },
      {
        label: 'にわとり', color: { ...chick, f: '#fffdf8', e: '#ecdcc4', r: '#dc6a5e', p: BLUSH },
        rows: [
          '.....r.r.r...', '.....rrrrr...', '....#fffff#..', '...#fffffff#.', '...#f#fff#f#.', '...#ffkkkff#.', '...#pffrffp#.',
          '....BBBBBBB..', '##..#fBBff#..', '#f##fffffff#.', '#fffeeeffff#.', '#ffffeeefff#.', '.#fffffffff#.', '..#########..', '....kk.kk....',
        ],
      },
    ],
  },
  penguin: {
    name: 'ペンギン', color: penguin,
    face: ['...#####...', '..#ddddd#..', '.#ddddddd#.', '.#dwwdwwd#.', '.#w#wdw#w#.', '.#wwkkkww#.', '.#pwwkwwp#.', '.#dwwwwwd#.', '..#######..', ...TAIL],
    stages: [
      { label: 'たまご', rows: EGG, color: { ...penguin, f: '#f3f6f8', e: '#c9d5de' } },
      { label: 'ひな', rows: [...PENGUIN_HEAD, '...BBBBBBB...', '..#dfBBffd#..', '.#d#fffff#d#.', '..##fffff##..', '...kk...kk...'], color: { ...penguin, '#': '#6f7883', d: '#bcc5ce', f: '#eef0f1' } },
      { label: 'おとな', rows: [...PENGUIN_HEAD, '...BBBBBBB...', '..#dfBBffd#..', '.#ddfBfffdd#.', '.#d#fffff#d#.', '.#d#fffff#d#.', '..##fffff##..', '..##fffff##..', '...kk...kk...'], color: penguin },
    ],
  },
};
