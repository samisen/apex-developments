/**
 * The drafting view's extra layers: furniture blocks, chained dimensions and
 * structural axes.
 *
 * Everything here is derived from the same plan the classic view draws, in
 * the same metres, so switching views never changes a number — only how the
 * drawing is dressed. Pure functions, so the template can call them through
 * computed signals and they stay testable on their own.
 */
import { FloorPlan, PlanRoom } from '../../core/villa-config';

export type DrawStyle = 'drafting' | 'classic';

/** One primitive of a furniture block. Coordinates are plan metres. */
export type Shape =
  | { t: 'rect'; x: number; y: number; w: number; h: number; r?: number; cls?: string }
  | { t: 'circle'; cx: number; cy: number; r: number; cls?: string }
  | { t: 'ellipse'; cx: number; cy: number; rx: number; ry: number; cls?: string }
  | { t: 'line'; x1: number; y1: number; x2: number; y2: number; cls?: string };

export interface ChainDim {
  axis: 'h' | 'v';
  /** Breakpoints along the axis, in order. */
  stops: number[];
  at: number;
  /** Which side of the line the figures sit on. */
  side: -1 | 1;
}

export interface Axis {
  axis: 'x' | 'y';
  at: number;
  label: string;
  from: number;
  to: number;
  bubble: { x: number; y: number };
}

const R = (n: number) => Math.round(n * 100) / 100;

/** Breakpoints where a row of rooms meets a given edge of the building. */
function edgeStops(rooms: PlanRoom[], edge: 'top' | 'right' | 'left', box: Box): number[] {
  const eps = 0.01;
  const set = new Set<number>();
  for (const r of rooms) {
    if (edge === 'top' && Math.abs(r.y - box.y) < eps) {
      set.add(R(r.x));
      set.add(R(r.x + r.w));
    }
    if (edge === 'right' && Math.abs(r.x + r.w - (box.x + box.w)) < eps) {
      set.add(R(r.y));
      set.add(R(r.y + r.h));
    }
    if (edge === 'left' && Math.abs(r.x - box.x) < eps) {
      set.add(R(r.y));
      set.add(R(r.y + r.h));
    }
  }
  return [...set].sort((a, b) => a - b);
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Room by room along the top and down the right: what a builder measures off. */
export function chainDims(plan: FloorPlan, box: Box | null): ChainDim[] {
  if (!box) return [];
  const inside = plan.rooms.filter((r) => r.counts && r.x >= box.x - 0.01 && r.x + r.w <= box.x + box.w + 0.01);
  const out: ChainDim[] = [];
  const top = edgeStops(inside, 'top', box);
  if (top.length > 2) out.push({ axis: 'h', stops: top, at: box.y - 1.1, side: -1 });
  // the right edge is free unless an outbuilding sits close beside it
  const crowded = plan.rooms.some((r) => r.x >= box.x + box.w + 0.5 && r.x < box.x + box.w + 2.2);
  const right = edgeStops(inside, 'right', box);
  if (right.length > 2) {
    out.push({ axis: 'v', stops: right, at: box.x + box.w + (crowded ? 0.7 : 1.1), side: 1 });
  }
  return out;
}

/** Structural grid: lettered across, numbered down, at the walls that carry. */
export function axes(plan: FloorPlan, box: Box | null): Axis[] {
  if (!box) return [];
  const inside = plan.rooms.filter((r) => r.counts && r.x >= box.x - 0.01);
  const xs = edgeStops(inside, 'top', box);
  const ys = edgeStops(inside, 'left', box);
  // lettered bubbles go under the plan: the space above belongs to the dimensions
  const bottom = Math.max(plan.maxY, box.y + box.h) + 1.4;
  const left = Math.min(plan.minX, box.x) - 1.2;
  const out: Axis[] = [];
  xs.forEach((x, i) =>
    out.push({
      axis: 'x', at: x, label: String.fromCharCode(65 + i),
      from: box.y - 0.8, to: bottom - 0.45, bubble: { x, y: bottom },
    }),
  );
  ys.forEach((y, i) =>
    out.push({
      axis: 'y', at: y, label: String(i + 1),
      from: left + 0.45, to: box.x + box.w + 0.8, bubble: { x: left, y },
    }),
  );
  return out;
}

/* ---------------------------------------------------------- furniture --- */

/**
 * A plausible furnishing for every room the plan draws, scaled to the room
 * and kept clear of its door. Blocks, not renderings: outlines at furniture
 * sizes so the room reads as livable and its scale reads at a glance.
 */
export function furniture(plan: FloorPlan): Shape[] {
  const out: Shape[] = [];
  for (const room of plan.rooms) out.push(...furnish(room));
  return out;
}

function furnish(r: PlanRoom): Shape[] {
  const id = r.id;
  if (r.kind === 'bed') return bed(r, id === 'bed-0');
  if (r.kind === 'bath') return bath(r);
  if (id === 'living' || id === 'upper-lounge') return lounge(r);
  if (id === 'kitchen') return kitchen(r);
  if (r.kind === 'pool') return id === 'pool' ? poolSteps(r) : spa(r);
  if (id === 'deck' || id === 'terrace') return loungers(r);
  if (id === 'carport') return car(r);
  if (id === 'staff') return single(r);
  return [];
}

function bed(r: PlanRoom, master: boolean): Shape[] {
  // door is on the hall (left) wall near the top, so the bed heads the far wall
  const L = master ? 2.15 : 2.05;
  const W = Math.min(master ? 1.9 : 1.6, r.h - 1.3);
  if (W < 0.9 || r.w < L + 1.2) return [];
  const x = r.x + r.w - 0.12 - L;
  const y = r.y + r.h / 2 - W / 2 + 0.25;
  const shapes: Shape[] = [
    { t: 'rect', x, y, w: L, h: W, r: 0.06 },
    // duvet turned back
    { t: 'line', x1: x + L * 0.72, y1: y, x2: x + L * 0.72, y2: y + W, cls: 'fine' },
    { t: 'line', x1: x + L * 0.66, y1: y, x2: x + L * 0.66, y2: y + W, cls: 'fine' },
    // pillows at the head (far wall)
    { t: 'rect', x: x + L - 0.55, y: y + 0.1, w: 0.42, h: W / 2 - 0.15, r: 0.08 },
    { t: 'rect', x: x + L - 0.55, y: y + W / 2 + 0.05, w: 0.42, h: W / 2 - 0.15, r: 0.08 },
  ];
  // bedside tables
  if (y - r.y > 0.6) shapes.push({ t: 'rect', x: x + L - 0.5, y: y - 0.5, w: 0.45, h: 0.42, r: 0.04 });
  if (r.y + r.h - (y + W) > 0.6) shapes.push({ t: 'rect', x: x + L - 0.5, y: y + W + 0.08, w: 0.45, h: 0.42, r: 0.04 });
  // wardrobe along the bottom wall, clear of the door
  if (r.h > 3.4 && r.w > 3.6) {
    shapes.push({ t: 'rect', x: r.x + 0.25, y: r.y + r.h - 0.68, w: Math.min(2.2, r.w - L - 0.6), h: 0.58, cls: 'fine' });
  }
  return shapes;
}

function bath(r: PlanRoom): Shape[] {
  if (r.w < 1.5 || r.h < 2) return [];
  const s: Shape[] = [];
  // shower in the top corner, glass line and a drain
  const sw = Math.min(1.0, r.w - 0.3);
  s.push({ t: 'rect', x: r.x + r.w - sw - 0.1, y: r.y + 0.1, w: sw, h: 1.0, cls: 'fine' });
  s.push({ t: 'line', x1: r.x + r.w - sw - 0.1, y1: r.y + 0.1, x2: r.x + r.w - 0.1, y2: r.y + 1.1, cls: 'fine' });
  s.push({ t: 'line', x1: r.x + r.w - 0.1, y1: r.y + 0.1, x2: r.x + r.w - sw - 0.1, y2: r.y + 1.1, cls: 'fine' });
  // basin on a vanity along the far wall
  const vy = r.y + r.h / 2 - 0.1;
  s.push({ t: 'rect', x: r.x + r.w - 0.58, y: vy - 0.45, w: 0.48, h: 0.9, r: 0.04 });
  s.push({ t: 'ellipse', cx: r.x + r.w - 0.34, cy: vy, rx: 0.16, ry: 0.24 });
  // WC near the door end
  const wy = r.y + r.h - 0.85;
  if (wy - (vy + 0.45) > 0.1) {
    s.push({ t: 'rect', x: r.x + r.w - 0.32, y: wy, w: 0.22, h: 0.42, r: 0.03 });
    s.push({ t: 'ellipse', cx: r.x + r.w - 0.56, cy: wy + 0.21, rx: 0.26, ry: 0.18 });
  }
  return s;
}

function lounge(r: PlanRoom): Shape[] {
  if (r.w < 3 || r.h < 3) return [];
  const s: Shape[] = [];
  // sofa faces the open (deck) side on the left
  const sl = Math.min(2.6, r.h - 1.2);
  const sx = r.x + r.w - 1.05;
  const sy = r.y + r.h / 2 - sl / 2;
  s.push({ t: 'rect', x: sx, y: sy, w: 0.9, h: sl, r: 0.1 });
  s.push({ t: 'line', x1: sx + 0.22, y1: sy + 0.1, x2: sx + 0.22, y2: sy + sl - 0.1, cls: 'fine' });
  s.push({ t: 'line', x1: sx + 0.22, y1: sy + sl / 3, x2: sx + 0.9, y2: sy + sl / 3, cls: 'fine' });
  s.push({ t: 'line', x1: sx + 0.22, y1: sy + (2 * sl) / 3, x2: sx + 0.9, y2: sy + (2 * sl) / 3, cls: 'fine' });
  // coffee table and rug
  s.push({ t: 'rect', x: sx - 1.25, y: r.y + r.h / 2 - 0.55, w: 0.8, h: 1.1, r: 0.05 });
  s.push({ t: 'rect', x: sx - 2.1, y: sy - 0.25, w: 2.0, h: sl + 0.5, cls: 'fine dashed' });
  // two armchairs across the table
  if (r.w > 4.2) {
    s.push({ t: 'rect', x: sx - 2.6, y: r.y + r.h / 2 - 1.05, w: 0.75, h: 0.75, r: 0.12 });
    s.push({ t: 'rect', x: sx - 2.6, y: r.y + r.h / 2 + 0.3, w: 0.75, h: 0.75, r: 0.12 });
  }
  return s;
}

function kitchen(r: PlanRoom): Shape[] {
  if (r.w < 3 || r.h < 2.4) return [];
  const s: Shape[] = [];
  const d = 0.62;
  // run of counter along the bottom wall, with hob and sink
  const cw = Math.min(r.w - 0.4, 4.2);
  const cy = r.y + r.h - d - 0.08;
  s.push({ t: 'rect', x: r.x + 0.2, y: cy, w: cw, h: d });
  const hx = r.x + 0.2 + cw * 0.3;
  for (const [dx, dy] of [[-0.14, 0.17], [0.14, 0.17], [-0.14, 0.43], [0.14, 0.43]]) {
    s.push({ t: 'circle', cx: hx + dx, cy: cy + dy, r: 0.09, cls: 'fine' });
  }
  s.push({ t: 'rect', x: r.x + 0.2 + cw * 0.62, y: cy + 0.1, w: 0.6, h: 0.42, r: 0.05, cls: 'fine' });
  // dining table with chairs, in the open half
  const tw = Math.min(2.0, r.w - 1.8);
  const th = 0.9;
  if (tw > 1 && cy - r.y > th + 1.1) {
    const tx = r.x + r.w / 2 - tw / 2 + 0.4;
    const ty = r.y + (cy - r.y) / 2 - th / 2;
    s.push({ t: 'rect', x: tx, y: ty, w: tw, h: th, r: 0.04 });
    const seats = Math.max(2, Math.floor(tw / 0.65));
    for (let i = 0; i < seats; i++) {
      const cx = tx + (tw / seats) * (i + 0.5) - 0.2;
      s.push({ t: 'rect', x: cx, y: ty - 0.48, w: 0.4, h: 0.4, r: 0.06, cls: 'fine' });
      s.push({ t: 'rect', x: cx, y: ty + th + 0.08, w: 0.4, h: 0.4, r: 0.06, cls: 'fine' });
    }
  }
  return s;
}

function poolSteps(r: PlanRoom): Shape[] {
  const s: Shape[] = [];
  // entry steps across the top end, and a coping line inset from the edge
  for (let i = 1; i <= 3; i++) {
    s.push({ t: 'line', x1: r.x, y1: r.y + i * 0.32, x2: r.x + Math.min(1.6, r.w), y2: r.y + i * 0.32, cls: 'fine' });
  }
  s.push({ t: 'rect', x: r.x + 0.2, y: r.y + 0.2, w: r.w - 0.4, h: r.h - 0.4, cls: 'fine dashed' });
  return s;
}

function spa(r: PlanRoom): Shape[] {
  const m = Math.min(r.w, r.h);
  return [{ t: 'circle', cx: r.x + r.w / 2, cy: r.y + r.h / 2, r: m / 2 - 0.3, cls: 'fine' }];
}

function loungers(r: PlanRoom): Shape[] {
  if (r.w < 1.6 || r.h < 4) return [];
  const s: Shape[] = [];
  // two sun loungers near the pool edge, a side table between
  const lw = 0.7;
  const lh = 1.9;
  const x = r.x + 0.25;
  for (const y of [r.y + 0.6, r.y + 0.6 + lw + 0.5]) {
    s.push({ t: 'rect', x, y, w: lh, h: lw, r: 0.12 });
    s.push({ t: 'line', x1: x + 0.55, y1: y, x2: x + 0.55, y2: y + lw, cls: 'fine' });
  }
  s.push({ t: 'circle', cx: x + 0.4, cy: r.y + 0.6 + lw + 0.25, r: 0.17, cls: 'fine' });
  return s.filter((sh) => sh.t !== 'rect' || sh.x + sh.w <= r.x + r.w);
}

function car(r: PlanRoom): Shape[] {
  if (r.w < 4.6 || r.h < 2.2) return [];
  const L = 4.6;
  const W = 1.85;
  const x = r.x + (r.w - L) / 2;
  const y = r.y + (r.h - W) / 2;
  return [
    { t: 'rect', x, y, w: L, h: W, r: 0.45 },
    // windscreen and rear glass
    { t: 'line', x1: x + 1.25, y1: y + 0.18, x2: x + 1.25, y2: y + W - 0.18, cls: 'fine' },
    { t: 'line', x1: x + 3.55, y1: y + 0.2, x2: x + 3.55, y2: y + W - 0.2, cls: 'fine' },
    { t: 'rect', x: x + 1.25, y: y + 0.2, w: 2.3, h: W - 0.4, r: 0.15, cls: 'fine' },
  ];
}

function single(r: PlanRoom): Shape[] {
  if (r.w < 2.6 || r.h < 2.2) return [];
  return [
    { t: 'rect', x: r.x + r.w - 2.1, y: r.y + 0.15, w: 2.0, h: 0.95, r: 0.05 },
    { t: 'rect', x: r.x + r.w - 0.5, y: r.y + 0.25, w: 0.38, h: 0.75, r: 0.08, cls: 'fine' },
  ];
}
