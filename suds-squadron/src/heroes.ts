// Captain Laundry and Ironing Girl in flight, painted in code with the quest's shaded painter.
// Both fly straight up the screen in the classic superhero pose: arms and fists stretched overhead,
// head tucked between the arms, legs together with the boots trailing, and a cape (his red one,
// her white steam cape) rippling behind. Ironing Girl's red hair streams back past her shoulders.
// Outfits follow DESIGN.md and the walking sprites in `quest/src/hero.ts` and
// `fold-rush/src/partner.ts`. One routine draws every frame: five banking angles with four cape
// flutter frames, and twelve frames of the barrel roll, which turns the hero about the long axis so
// the front (face, logo) and the back (cape, ponytail) show in turn.
import { box, cyl, INK, Painter, poly, R, Ramp, Shader, ShapeOpts, sphere } from '../../quest/src/gfx';
import { CORAL, CYAN, HAIR, STEAM } from '../../fold-rush/src/partner';

export type Flyer = 'cl' | 'ig';

/** Captain Laundry's sprite size. Ironing Girl is drawn from the same design at `IG_SCALE`. */
export const CL_W = 34;
export const CL_H = 30;
/** The wingman canvas keeps the size ratio the wingman planes had to the main plane (26x24 to 34x30). */
export const IG_W = 26;
export const IG_H = 24;
export const IG_SCALE = 0.78;

export const BANK_STEPS = 5;
export const FLAPS = 4;
export const ROLL_FRAMES = 12;
const BANK_ANGLE = 0.14;

const CX = 17;
const CY = 15;
const METAL = R.silver.slice(0, 6);
const LOGO = ['.WWW.', 'W..ww', 'W.WW.', 'W..W.', '.WWW.'];
const LOGO_PAL = { W: '#ffffff', w: '#a8c8ff' };
const EMBLEM = ['..W..', '.WWW.', 'ccccc'];
const EMBLEM_PAL = { W: '#ffffff', c: '#a8f4f8' };
const CHEEK = '#ff9f8a';

export interface FlyerSet {
  /** [bank -2..2][cape flutter frame] */
  fly: HTMLCanvasElement[][];
  /** One full turn about the long axis. */
  roll: HTMLCanvasElement[];
}

export interface FlyOpts {
  /** Lean in radians, positive leans right. */
  rot: number;
  /** Cape and hair flutter frame, 0..3. */
  flap: number;
  /** Roll angle about the long axis (0 = facing the player), or null in normal flight. */
  spin: number | null;
}

/** Maps the 34x30 design space onto a (scaled, squashed, leaning) canvas for one paint call. */
class Fp {
  private ca: number;
  private sa: number;
  constructor(
    readonly p: Painter,
    private k: number,
    private ws: number,
    rot: number,
  ) {
    this.ca = Math.cos(rot);
    this.sa = Math.sin(rot);
  }

  /** `off` shifts a part sideways after the squash, which streams the cape out of a rolling hero. */
  shape(f: Shader, ramp: Ramp, o?: ShapeOpts, off = 0) {
    const { p, k, ws, ca, sa } = this;
    const ccx = p.w / 2,
      ccy = p.h / 2;
    return p.shape((X, Y) => {
      const dx = X - ccx,
        dy = Y - ccy;
      const ux = dx * ca + dy * sa,
        uy = -dx * sa + dy * ca;
      return f(CX + (ux / k - off) / ws, CY + uy / k);
    }, ramp, o);
  }

  px(x: number, y: number, col: string, off = 0) {
    const { p, k, ws, ca, sa } = this;
    const dx = ((x + 0.5 - CX) * ws + off) * k,
      dy = (y + 0.5 - CY) * k;
    p.px(Math.floor(p.w / 2 + dx * ca - dy * sa), Math.floor(p.h / 2 + dx * sa + dy * ca), col);
  }

  rows(x0: number, y0: number, rows: string[], pal: Record<string, string>) {
    rows.forEach((r, y) => {
      for (let x = 0; x < r.length; x++) if (pal[r[x]]) this.px(x0 + x, y0 + y, pal[r[x]]);
    });
  }
}

const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

/** Brightens the hair ramp and adds darker streaks that follow the hair flow, as on her walking sprite. */
function strands(f: Shader, k = 1.9): Shader {
  return (x, y) => {
    const v = f(x, y);
    if (v === null) return null;
    return 0.5 + v * 0.58 - (Math.sin(x * k + y * 0.9) > 0.7 ? 0.14 : 0);
  };
}

function capeShader(top: number, t: number, sway: number): (x: number, y: number) => number {
  return (x, y) => {
    const d = (y - top) / 15;
    return clamp(0.78 + 0.2 * Math.sin((x - sway * d) * 0.95 + t + 0.4) - 0.3 * d - (0.05 * Math.abs(x - CX)) / 4);
  };
}

export function paintFlyer(who: Flyer, o: FlyOpts, w = who === 'cl' ? CL_W : IG_W, h = who === 'cl' ? CL_H : IG_H, k = who === 'cl' ? 1 : IG_SCALE): HTMLCanvasElement {
  const ig = who === 'ig';
  const rolling = o.spin !== null;
  const cosS = rolling ? Math.cos(o.spin!) : 1;
  const back = cosS < 0;
  const ws = rolling ? Math.max(0.28, Math.abs(cosS)) : 1;
  const side = rolling ? Math.sin(o.spin!) : 0;
  const t = (o.flap * Math.PI) / 2;
  const sway = Math.sin(t) * 1.7;
  const p = new Painter(w, h);
  const f = new Fp(p, k, ws, o.rot);
  const suit: Ramp = ig ? CORAL : R.navy;
  const lift = ig ? 0 : 1;
  const trim: Ramp = ig ? CYAN : R.silver;
  const capeRamp: Ramp = ig ? STEAM : R.red;
  const capeOff = side * 7.5;
  const spread = rolling ? 1.12 : 1;

  const cape = () => {
    const hem = back ? 25.8 : 27.8;
    const drift = (y: number) => (sway * (y - 12.6)) / 14;
    const pts: [number, number][] = [
      [CX - 5.4, 12],
      [CX + 5.4, 12],
      [CX + 8.6 * spread + drift(18), 18],
      [CX + 11.6 * spread + drift(24), hem - 1.2],
    ];
    for (let i = 0; i <= 6; i++) pts.push([CX + (11.8 - (23.6 * i) / 6) * spread + sway * 0.9, hem + 1.6 * Math.sin(t + i * 1.25)]);
    pts.push([CX - 8.6 * spread + drift(18), 18]);
    f.shape(poly(pts, capeShader(12, t, sway)), capeRamp, undefined, capeOff);
  };

  const hairFlow = () => {
    const a = Math.sin(t + 0.9) * 1.6,
      b = Math.sin(t + 2.5) * 1.6;
    for (const [s, sw] of [
      [-1, a],
      [1, b],
    ] as const) {
      f.shape(
        strands(
          poly(
            [
              [CX + s * 4.2, 8.4],
              [CX + s * 6.8, 12.4],
              [CX + s * (7.4 + sw * 0.15), 19],
              [CX + s * 6.2 + sw * 1.5, 27],
              [CX + s * 4.4 + sw * 0.5, 20],
              [CX + s * 3.4, 13],
            ],
            (x, y) => 1.1 - (y - 8) * 0.014 - Math.abs(x - CX - s * 5.4) * 0.05 - (s > 0 ? 0.08 : 0),
          ),
        ),
        HAIR,
        { edge: HAIR[2] },
        capeOff,
      );
    }
  };

  const ponytail = () => {
    f.shape(
      strands(
        poly(
          [
            [CX - 2.4, 13],
            [CX + 2.4, 13],
            [CX + 2.6 + sway * 0.5, 19],
            [CX + 1.2 + sway * 1.3, 26],
            [CX - 1.2 + sway * 1.3, 26],
            [CX - 2.6 + sway * 0.5, 19],
          ],
          (x, y) => 1.1 - (y - 13) * 0.014 - Math.abs(x - CX + 1.5) * 0.04,
        ),
        2.3,
      ),
      HAIR,
      { edge: HAIR[2] },
      capeOff * 0.4,
    );
  };

  const legs = () => {
    f.shape(cyl(CX - 3.7, 19, CX - 0.2, 28.6, 1.2), suit, { shift: lift - (ig ? 0 : 1) });
    f.shape(cyl(CX + 0.2, 19, CX + 3.7, 28.6, 1.2), suit, { shift: lift - (ig ? 0 : 1) });
  };
  const boots = () => {
    for (const x0 of [CX - 4, CX + 0.3]) f.shape(cyl(x0, 25, x0 + 3.7, 29.6, 1.5, 0.25, -0.4), trim);
  };

  const torso = () => {
    f.shape(
      poly(
        [
          [CX - 5.6, 12],
          [CX + 5.6, 12],
          [CX + 3.7, 19.8],
          [CX - 3.7, 19.8],
        ],
        (x, y) => 0.88 - ((x - CX + 5.6) / 11.2) * 0.45 - (y - 12) * 0.012,
      ),
      suit,
      { shift: lift },
    );
    if (ig) {
      f.shape(box(CX - 3.8, 18.6, CX + 3.8, 20.2, 0.7), CYAN, { edge: false });
      if (!back) f.rows(CX - 2, 14.8, EMBLEM, EMBLEM_PAL);
    } else {
      f.shape(box(CX - 4, 18.6, CX + 4, 20.2, (x) => 0.9 - ((x - CX + 4) / 8) * 0.4), R.gold, { edge: false });
      if (!back) {
        f.shape(box(CX - 1.4, 18.6, CX + 1.4, 20.2, 0.85), R.gold, { edge: false });
        f.px(CX - 1, 19, R.gold[1]);
        f.px(CX, 19, R.gold[1]);
        f.rows(CX - 2, 13.6, LOGO, LOGO_PAL);
      }
    }
  };

  const shoulders = () => {
    f.shape(sphere(CX - 6, 13, 2.5, 2.2, 0.2), trim);
    f.shape(sphere(CX + 6, 13, 2.5, 2.2, 0.2), trim);
  };

  /** Arms stretched straight up either side of the head, ending in clenched fists. */
  const arms = () => {
    for (const s of [-1, 1]) {
      f.shape(cyl(s < 0 ? CX - 7.6 : CX + 4.8, 4.6, s < 0 ? CX - 4.8 : CX + 7.6, 14.4, 1.2), suit, { shift: lift + (s > 0 ? -1 : 0) });
    }
  };

  const fists = () => {
    for (const s of [-1, 1]) {
      const x = CX + s * 6.2;
      f.shape(cyl(x - 2.5, 1.6, x + 2.5, 6, 2, 0.28, -0.4), trim, { shift: s > 0 ? -1 : 0 });
      f.shape(box(x - 1.8, 4.5, x + 1.8, 5, 0.3), trim, { edge: false, shift: -2 });
    }
  };

  /** The head sits one row lower than the design coordinates below, tucked under the fists. */
  const hd = {
    shape: (g: Shader, ramp: Ramp, o?: ShapeOpts) => f.shape((x, y) => g(x, y - 1), ramp, o),
    px: (x: number, y: number, c: string) => f.px(x, y + 1, c),
  };

  const headCL = () => {
    const hc = 9;
    const helm = hd.shape(sphere(CX, hc, 4.6, 4.5, 0.2), METAL);
    hd.shape(sphere(CX, hc + 2, 5.2, 4.4, 0.5), METAL, { clip: helm, edge: false });
    for (const s of [-1, 1]) hd.shape(sphere(CX + s * 4.9, hc + 1.2, 1.2, 1.8, 0.2), R.silver);
    if (!back) {
      const inHelm = sphere(CX, hc, 4.6, 4.5);
      const face = sphere(CX, hc + 1.5, 3.6, 3.1, 0.62);
      hd.shape((x, y) => (inHelm(x, y) === null ? null : face(x, y)), R.yellow, { edge: R.yellow[0] });
      for (const x of [15, 18]) {
        hd.px(x, 9, INK);
        hd.px(x, 10, INK);
      }
      for (let x = 15; x <= 18; x++) hd.px(x, 12, INK);
      hd.px(14, 11, INK);
      hd.px(19, 11, INK);
    }
    hd.px(13, 5, '#ffffff');
    hd.px(14, 5, '#ffffff');
    hd.px(13, 6, '#ffffff');
  };

  const band = (y: number) => {
    hd.shape((x, yy) => {
      const c = ((x - CX) / 5) ** 2 * 1.3;
      return Math.abs(x - CX) <= 5 && yy >= y + c && yy <= y + 1.6 + c ? 0.55 + 0.35 * (1 - Math.abs(x - CX + 2) / 6) : null;
    }, R.silver, { edge: false });
  };

  const headIG = () => {
    const hc = 9.2;
    hd.shape(strands(sphere(CX, hc, 5.2, 5, 0.5)), HAIR, { edge: HAIR[2] });
    if (!back) {
      hd.shape(sphere(CX, hc + 1.6, 3.6, 3.2, 0.6), R.skin, { edge: R.skin[1] });
      hd.shape(
        strands(
          poly(
            [
              [CX - 4.4, 6.6],
              [CX + 4.4, 6.6],
              [CX + 3.5, 8.8],
              [CX + 1.8, 7.8],
              [CX, 9],
              [CX - 1.8, 7.8],
              [CX - 3.5, 8.8],
            ],
            (x, y) => 1.1 - (y - 6.6) * 0.08 - Math.abs(x - CX + 3) * 0.012,
          ),
        ),
        HAIR,
        { edge: HAIR[2] },
      );
      for (const s of [-1, 1]) hd.shape(strands(sphere(CX + s * 4.6, hc + 2.8, 1.4, 3.4, 0.4), 2.4), HAIR, { edge: HAIR[2], shift: s > 0 ? 1 : 0 });
      band(4.9);
      hd.px(15, 5, R.gold[3]);
      hd.px(16, 4, R.gold[4]);
      hd.px(17, 4, R.gold[4]);
      hd.px(18, 5, R.gold[3]);
      hd.px(16, 5, '#4fdae6');
      hd.px(17, 5, '#4fdae6');
      for (const x of [15, 18]) {
        hd.px(x, 10, INK);
        hd.px(x, 11, INK);
      }
      hd.px(14, 12, CHEEK);
      hd.px(19, 12, CHEEK);
      hd.px(16, 13, '#ffffff');
      hd.px(17, 13, '#ffffff');
    } else band(6.6);
  };

  if (!back) {
    cape();
    if (ig) hairFlow();
    legs();
    boots();
    torso();
    shoulders();
    arms();
    if (ig) headIG();
    else headCL();
    fists();
  } else {
    legs();
    torso();
    cape();
    boots();
    shoulders();
    arms();
    if (ig) {
      ponytail();
      headIG();
    } else headCL();
    fists();
  }
  return p.render();
}

export function buildFlyers(): Record<Flyer, FlyerSet> {
  const make = (who: Flyer): FlyerSet => ({
    fly: Array.from({ length: BANK_STEPS }, (_, b) => Array.from({ length: FLAPS }, (_, fl) => paintFlyer(who, { rot: (b - 2) * BANK_ANGLE, flap: fl, spin: null }))),
    roll: Array.from({ length: ROLL_FRAMES }, (_, i) => paintFlyer(who, { rot: 0, flap: i % FLAPS, spin: (i / ROLL_FRAMES) * Math.PI * 2 })),
  });
  return { cl: make('cl'), ig: make('ig') };
}
