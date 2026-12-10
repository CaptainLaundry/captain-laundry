import type { Track } from './audio';

// Map legend
//   walls    # tile  W washers  Q dryers  % brick  | pipes  + metal  ~ lint  [ shelves  U drum  S sign  X exit switch
//   doors    D door  r/b/y red/blue/yellow tag doors  H secret wall (looks like the level's base wall)
//   floor    . or space, $ secret spot (counts as found when stepped on)
//   start    P
//   enemies  z sock zombie  i detergent imp  g dryer-sheet ghost  h hamper brute  M Spin Cycle Overlord
//            Z I G K are the same four but skipped on the easiest setting
//   health   t towel  T towel stack  F fresh linen    armor  a starch can  A starch drum
//   ammo     c soap bottle  C soap crate  e softener jug  E softener case  p pods  n pod tub  v steam can  V steam tank
//   weapons  2 softener sprayer  3 steam iron  4 pod launcher  5 industrial agitator
//   keys     R B Y laundry tags
//   decor    k basket  x fizz barrel  o column  l hanging lamp  q sock pile

export type FloorTex = 'lino' | 'concrete' | 'grate' | 'teal' | 'drum' | 'lint';
export type CeilTex = 'panels' | 'pipes' | 'dark' | 'drum';

export interface LevelDef {
  name: string;
  sub: string;
  music: Track;
  /** Par time in seconds. */
  par: number;
  /** Wall a secret door imitates. */
  wall: string;
  floor: FloorTex;
  ceil: CeilTex;
  /** Base light, 0..1. */
  light: number;
  /** Distance fade per tile. */
  fog: number;
  /** Start heading in radians (0 = east, PI/2 = south). */
  angle: number;
  boss?: boolean;
  map: string[];
}

const N = -Math.PI / 2;

export const LEVELS: LevelDef[] = [
  {
    name: 'FRONT COUNTER',
    sub: 'SUDS CITY MEGA-LAUNDROMAT',
    music: 'lvl1',
    par: 150,
    wall: '#',
    floor: 'lino',
    ceil: 'panels',
    light: 0.92,
    fog: 0.055,
    angle: 0,
    map: [
      '#########WWWWWWWWWWWWWW#########',
      '#.......#..............#.......#',
      '#.P.....#..z........z..#....R..#',
      '#.......#..............#.i.....#',
      '#...l...D....k....k....D.......#',
      '#.t.....#......l.......#...2...#',
      '#....c..#..i.......Z...#.e...z.#',
      '#.......#..............#.......#',
      '####D####..............####D####',
      '#.......#WW..........WW#.......#',
      '#..z....#WW....z.....WW#..c..i.#',
      '#.......#WW..........WW#z....t.#',
      '#c..x...S..............#.......#',
      '#.......#######D###########D####',
      '#...T...D.........Z......c.....#',
      '#.......#......................#',
      '##H#################r###########',
      '#$.a######......i.........z....#',
      '#.C.######...o.......o.......l.#',
      '#T.c######.z.......I.......i...#',
      '##########......t..............X',
      '##########...o.......o....c....#',
      '##########..........z..........#',
      '################################',
    ],
  },
  {
    name: 'BOILER ROOM',
    sub: 'WHERE THE HOT WATER LIVES',
    music: 'lvl2',
    par: 210,
    wall: '%',
    floor: 'concrete',
    ceil: 'pipes',
    light: 0.78,
    fog: 0.07,
    angle: N,
    map: [
      '%%%%%%%%%%++++++++++++++++%%%%%%%%%%',
      '%c.......%................%B.....G.%',
      '%...z....%..i..........i..%||||||..%',
      '%..2...e.%..o...o..o...o..%...g....%',
      '%........%................%..||||||%',
      '%..l.....D.......l........%.....e..%',
      '%........%..o...o..o...o..%||||||..%',
      '%.z....c.%....z......G....%..v.g...%',
      '%........%................%..||||||%',
      '%a.....T.%.......3........%........%',
      '%%%%%%%%%%..o...o..o...o..%||||||..%',
      '%........|...g.........v..D...Z....%',
      '%..z.....|................%%%%%%%%%%',
      '%......c.D.....x....x.....%%%%%%%%%%',
      '%...l....|..o...o..o...o..%%%%%%%%%%',
      '%.I......|....i......z....%%%%%%%%%%',
      '%........|.......t........%%%%%%%%%%',
      '%%%%D%%%%%+++++++b++++++++%%%%%%%%%%',
      '%........%................%%%%%%%%%%',
      '%..c.....%..o..........o..%$..V%%%%%',
      '%........%....i....i......H....%%%%%',
      '%.....t..%................%A..c%%%%%',
      '%..P.....%..z....G.....z..%T...%%%%%',
      '%........%..o..........o..%%%%%%%%%%',
      '%e.......%......l.........%%%%%%%%%%',
      '%%%%%%%%%%%%%%%%%X%%%%%%%%%%%%%%%%%%',
    ],
  },
  {
    name: 'FOLDING FLOOR',
    sub: 'MIND THE HAMPERS',
    music: 'lvl3',
    par: 270,
    wall: '#',
    floor: 'teal',
    ceil: 'panels',
    light: 0.82,
    fog: 0.06,
    angle: N,
    map: [
      '########################################',
      '#..............#+......+#..............#',
      '#.[[[[.[[[[.[[.#+.n..n.+#.kk.......kk..#',
      '#..i...........#+......+#....i...i.....#',
      '#.[[[[.[[[[.[[.#+..4...+#.......h......X',
      '#......z.......#+......+#.kk.......kk..#',
      '#.[[[[.[[[[.[[.#+.K..h.+#..z....G......#',
      '#Y........I...c#+R....v+#......T.......#',
      '#..............#+......+#..c...........#',
      '###########D########y########r##########',
      '#......#........................#......#',
      '#.c..z.#..kkkk....kkkk....kkkk..#.z..c.#',
      '#..2...#........z..........i....#......#',
      '#..T...#..kkkk....kkkk....kkkk..#...g..#',
      '#...3..#....i.........G.........#......#',
      '#....i.D........................D.t....#',
      '#......#..kkkk....kkkk....kkkk..#....Z.#',
      '#e.....#......h.......z.........#...n..#',
      '###D####..kkkk....kkkk....kkkk..####D###',
      '#......#..........l.....c.......#......#',
      '#.z....#....e..........x........#..h...#',
      '#......############D#############......#',
      '#...p..#########......##########.v..c..#',
      '#......#$..#####.c..c.##########.......#',
      '#..I...HC.T#####......##########...i...#',
      '#......#..a#####..P...##########.......#',
      '#v....a#########...t..##########T....A.#',
      '########################################',
    ],
  },
  {
    name: 'LINT TRAP DEPTHS',
    sub: 'THE LEGION NESTS BELOW',
    music: 'lvl4',
    par: 330,
    wall: '~',
    floor: 'lint',
    ceil: 'dark',
    light: 0.66,
    fog: 0.085,
    angle: N,
    map: [
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~............~............~............~',
      '~..o......o..~.z...v..v.z.~.V........c.~',
      '~....g..g....~............~....i.......~',
      '~............~....o..o....~............~',
      'X......K.....r.....5......D..I....z....~',
      '~............~....o..o....~............~',
      '~..o..i...o..~..h......G..~.~~~~..~~~~.~',
      '~....T.......~R...........~..g......t..~',
      '~............~.....l......~a..........n~',
      '~~~~~~~~~~~~~~~~~~~~y~~~~~~~~~~~~~~~~~~~',
      '~............~............|............|',
      '~.~~~~~~~~~~.~..o......o..|.|||....|||.|',
      '~.~B.......~.~....i..i....|.|.h....i.|.|',
      '~.~.z......~.~............|.|........|.|',
      '~.~~~~~.~~~~.D....x..x....b...v....Z...|',
      '~............~............|.|........|.|',
      '~..i....G....~..o..z...o..|.|..g..T..|.|',
      '~............~......l.....|.|||....|||.|',
      '~...c....e...~...c....e...|............|',
      '~....z.......~............|.....Y......|',
      '~~~~~~~~~~~~~~~~~~~~D~~~~~~~~~~~~~~~~~~~',
      '~..............~........~........~~~~~~~',
      '~..x....z......~.c....c.~..h.....~$....~',
      '~...3......4...~........~........~.T.V.~',
      '~...c.....i....D........D.....v..H.....~',
      '~..............~...t....~........~.A.F.~',
      '~..e......t....~...P....~..I..c..~.....~',
      '~......p.......~........~........~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
    ],
  },
  {
    name: 'THE SPIN CHAMBER',
    sub: 'HEART OF THE OVERLORD',
    music: 'boss',
    par: 240,
    wall: 'U',
    floor: 'drum',
    ceil: 'drum',
    light: 0.74,
    fog: 0.05,
    angle: N,
    boss: true,
    map: [
      'UUUUUUUUUUUUUUUUUUUUUUUUUUUUUU',
      'UUUUUUUU..............UUUUUUUU',
      'UUUUU....................UUUUU',
      'UUU..T..................T..UUU',
      'UU.....i..............i.....UU',
      'UU..........................UU',
      'U.......o............o.......U',
      'U............................U',
      'U..n......................V..U',
      'U............................U',
      'U.............M..............U',
      'U....o..................o....U',
      'U............................U',
      'U..A......................v..U',
      'U............................U',
      'U.........z........z.........U',
      'U.......o............o.......U',
      'UU..e....................n..UU',
      'UU..........................UU',
      'UUU...T................T...UUU',
      'UUUUU....................UUUUU',
      'UUUUUUUU..............UUUUUUUU',
      'UUUUUUUUUUUUUUDUUUUUUUUUUUUUUU',
      'UUUUUUUUU............UUUUUUUUU',
      'UUUUUUUUU.2..3..4..5.UUUUUUUUU',
      'UUUUUUUUU............UUUUUUUUU',
      'UUUUUUUUU.V..n..E..A.UUUUUUUUU',
      'UUUUUUUUU............UUUUUUUUU',
      'UUUUUUUUU..T......T..UUUUUUUUU',
      'UUUUUUUUU.....P......UUUUUUUUU',
      'UUUUUUUUUUUUUUUUUUUUUUUUUUUUUU',
    ],
  },
];

export const WALL_CHARS = '#WQ%|+~[USX';
export const DOOR_CHARS = 'DrbyH';
export const ENEMY_CHARS = 'zighZIGKM';
export const ITEM_CHARS = 'tTFaAcCeEpnvV2345RBY';
export const DECOR_CHARS = 'kxolq';
