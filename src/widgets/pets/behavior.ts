/**
 * What a desktop pet does next. Pure functions so the behavior is testable;
 * the widget supplies the random numbers (`rand`, 0..1) and the clock.
 *
 * Two sprite sheets per animal (drawn from docs/pet-sprite-prompts.md), 8
 * columns of square frames, facing right:
 * - assets/pets/<animal>.png, 10 rows: rows 0-9 below.
 * - assets/pets/<animal>-moves.png, 8 rows: rows 10-17 below (walking,
 *   running, greeting, ...). Optional: without it the pet stays in its spot
 *   and only turns its head (see `canDo`).
 */

import { msg } from "../../i18n";
export const PET_STATES = [
  "idle",
  "idle-alt",
  "doze",
  "sleep",
  "sleep-alt",
  "wake",
  "scared",
  "wave",
  "look",
  "chase",
  "happy",
  "pounce",
  // From the moves sheet.
  "walk",
  "run",
  "greet",
  "play",
  "sniff",
  "stretch",
  "yawn",
  "trick",
  // Looking around on its own: the look poses, a new one every second or so.
  "glance",
] as const;
export type PetState = (typeof PET_STATES)[number];

/** First row of the moves sheet, counting on from the main sheet's rows. */
export const MOVES_ROW = 10;

const ROWS: Record<PetState, number> = {
  idle: 0,
  "idle-alt": 1,
  doze: 2,
  sleep: 3,
  "sleep-alt": 4,
  wake: 5,
  scared: 6,
  wave: 7,
  look: 8,
  glance: 8,
  chase: 8,
  happy: 9,
  pounce: 9,
  walk: 10,
  run: 11,
  greet: 12,
  play: 13,
  sniff: 14,
  stretch: 15,
  yawn: 16,
  trick: 17,
};

export const PET_ANIMALS = ["panda", "otter", "cat", "yorkie", "chihuahua", "pug"] as const;
export type PetAnimal = (typeof PET_ANIMALS)[number];

export const PET_NAMES: Record<PetAnimal, string> = { panda: msg("Panda"), otter: msg("Otter"), cat: msg("Cat"), yorkie: msg("Yorkie"), chihuahua: msg("Chihuahua"), pug: msg("Pug") };

export const isPetAnimal = (v: unknown): v is PetAnimal => PET_ANIMALS.includes(v as PetAnimal);

/**
 * Which sheet row a state plays. The cat's main sheet has its run where the
 * others have look poses, so its look poses are the last moves row (where the
 * others have a trick).
 */
export function rowOf(state: PetState, animal: PetAnimal): number {
  if (animal === "cat" && (state === "look" || state === "glance")) return 17;
  return ROWS[state];
}

/** Whether the pet has art for a state (`moves`: its moves sheet is there). */
export function canDo(state: PetState, animal: PetAnimal, moves: boolean): boolean {
  if (state === "chase") return animal === "cat";
  if (state === "trick") return moves && animal !== "cat";
  if (state === "look" || state === "glance") return animal !== "cat" || moves;
  return ROWS[state] < MOVES_ROW || moves;
}

/** What to play instead when there's no art for a state, or null to skip it. */
export function standIn(state: PetState, animal: PetAnimal, moves: boolean): PetState | null {
  if (canDo(state, animal, moves)) return state;
  if (state === "greet") return "wave";
  if (state === "play") return "happy";
  return null;
}

/** A [min, max] range in ms. */
export type Span = readonly [number, number];

export const between = ([lo, hi]: Span, roll: number) => lo + roll * (hi - lo);

/** Each animal has its own habits. The idle weights are relative chances of what it does next. */
export interface Habits {
  idle: {
    rest: number;
    /** Its other idle: bamboo, hops, paw licking, its toy, ... */
    alt: number;
    glance: number;
    wander: number;
    sniff: number;
    trick: number;
    sleep: number;
  };
  /** Of its naps, the chance it sleeps its other way (pebble, yarn, blanket, ...). */
  sleepAlt: number;
  /** The other sleep is nodding off sitting up, before it tips over (the panda). */
  drowsy: boolean;
  /** Following the pointer means chasing a ball of yarn after it (the cat). */
  chases: boolean;
  /** Of its walks, the chance it dashes off running instead (zoomies). */
  zoomies: number;
  /** Chance it comes over when it notices your pointer (otherwise it just watches). */
  curiosity: number;
  /** How long it keeps following you, then how long it does its own thing. */
  follow: Span;
  bored: Span;
  /** Base px per frame. */
  walkStep: number;
  runStep: number;
}

export const HABITS: Record<PetAnimal, Habits> = {
  // Lazy: eats, naps, and mostly just turns its head.
  panda: {
    idle: { rest: 3, alt: 3, glance: 2, wander: 1, sniff: 0.5, trick: 0.7, sleep: 2.5 },
    sleepAlt: 0.5,
    drowsy: true,
    chases: false,
    zoomies: 0,
    curiosity: 0.3,
    follow: [8_000, 22_000],
    bored: [30_000, 100_000],
    walkStep: 3,
    runStep: 6,
  },
  // Playful and always on the go.
  otter: {
    idle: { rest: 1.5, alt: 3, glance: 1.5, wander: 3, sniff: 1, trick: 1.5, sleep: 1 },
    sleepAlt: 0.5,
    drowsy: false,
    chases: false,
    zoomies: 0.35,
    curiosity: 0.75,
    follow: [15_000, 45_000],
    bored: [15_000, 60_000],
    walkStep: 6,
    runStep: 14,
  },
  cat: {
    idle: { rest: 2.5, alt: 2, glance: 2, wander: 1.5, sniff: 0.7, trick: 0, sleep: 2.5 },
    sleepAlt: 0.4,
    drowsy: false,
    chases: true,
    zoomies: 0.25,
    curiosity: 0.6,
    follow: [10_000, 35_000],
    bored: [25_000, 90_000],
    walkStep: 5,
    runStep: 14,
  },
  yorkie: {
    idle: { rest: 2, alt: 2, glance: 1.5, wander: 2.5, sniff: 2, trick: 1, sleep: 1.5 },
    sleepAlt: 0.4,
    drowsy: false,
    chases: false,
    zoomies: 0.3,
    curiosity: 0.8,
    follow: [15_000, 50_000],
    bored: [15_000, 60_000],
    walkStep: 6,
    runStep: 14,
  },
  chihuahua: {
    idle: { rest: 2, alt: 2.5, glance: 1.5, wander: 2, sniff: 1, trick: 1, sleep: 2 },
    sleepAlt: 0.4,
    drowsy: false,
    chases: false,
    zoomies: 0.4,
    curiosity: 0.65,
    follow: [12_000, 40_000],
    bored: [20_000, 70_000],
    walkStep: 6,
    runStep: 16,
  },
  // A posh little gent: lounges with his paws crossed, naps a lot, barks instead
  // of getting scared (his "scared" row is a bark), and mostly stays put and
  // watches your pointer with a head tilt instead of following it.
  pug: {
    idle: { rest: 3, alt: 3, glance: 2, wander: 1, sniff: 1, trick: 1.2, sleep: 3 },
    sleepAlt: 0.5,
    drowsy: false,
    chases: false,
    zoomies: 0.3,
    curiosity: 0.15,
    follow: [8_000, 20_000],
    bored: [25_000, 90_000],
    walkStep: 4,
    runStep: 12,
  },
};

/** Frames per second (0 = a still pose): slow and calm, kind to the battery. */
export const PET_FPS: Record<PetState, number> = {
  idle: 3,
  "idle-alt": 5,
  doze: 4,
  sleep: 2,
  "sleep-alt": 2,
  wake: 5,
  scared: 8,
  wave: 6,
  look: 0,
  glance: 0,
  chase: 12,
  happy: 6,
  pounce: 7,
  walk: 8,
  run: 12,
  greet: 7,
  play: 7,
  sniff: 4,
  stretch: 5,
  yawn: 5,
  trick: 6,
};

/** States that play their 8 frames once, then move on. */
export const ONE_SHOT: ReadonlySet<PetState> = new Set(["doze", "wake", "scared", "wave", "happy", "pounce", "greet", "play", "stretch", "yawn", "trick"]);

/** States that last until the pet gets where it's going. */
export const MOVING: ReadonlySet<PetState> = new Set(["walk", "run", "chase"]);

export const isAsleep = (s: PetState) => s === "sleep" || s === "sleep-alt" || s === "doze";

/** Calm states the pointer can interrupt. */
export const SETTLED: ReadonlySet<PetState> = new Set(["idle", "idle-alt", "look", "glance", "sniff", "walk", "run"]);

/** How long a state lasts (ms), or null for one that ends when it arrives. Never a set number. */
export function stateDuration(state: PetState, roll: number, habits: Habits): number | null {
  // All 8 frames, then a beat on the last one.
  if (ONE_SHOT.has(state)) return Math.round((9.5 / PET_FPS[state]) * 1000);
  switch (state) {
    case "idle":
      return between([4_000, 12_000], roll);
    case "idle-alt":
      return between([4_000, 9_000], roll);
    case "glance":
      return between([2_000, 6_000], roll);
    case "look":
      return between([1_500, 4_500], roll);
    case "sniff":
      return between([2_000, 5_000], roll);
    case "sleep":
      return between([25_000, 90_000], roll);
    case "sleep-alt":
      // The panda nods off sitting up for a little while, then tips over.
      return habits.drowsy ? between([8_000, 16_000], roll) : between([25_000, 90_000], roll);
    default:
      return null;
  }
}

/** What the pet can do: its art (`moves`) and whether it's busy following you (no naps or walks then). */
export interface Context {
  animal: PetAnimal;
  moves: boolean;
  following: boolean;
}

/** Picks one of `options` by weight. */
export function pick<T>(options: [T, number][], roll: number): T {
  const total = options.reduce((n, [, w]) => n + Math.max(0, w), 0);
  let left = roll * total;
  for (const [value, w] of options) {
    if (w <= 0) continue;
    left -= w;
    if (left < 0) return value;
  }
  return options.find(([, w]) => w > 0)?.[0] ?? options[0][0];
}

/** What an idle pet does next, by its habits. */
function fromIdle(habits: Habits, ctx: Context, rand: () => number): PetState {
  const w = habits.idle;
  const ok = (s: PetState, weight: number): [PetState, number] => [s, canDo(s, ctx.animal, ctx.moves) ? weight : 0];
  const choice = pick<PetState | "sleepy">(
    [
      ["idle", w.rest],
      ["idle-alt", w.alt],
      ok("glance", ctx.following ? 0 : w.glance),
      ok("walk", ctx.following ? 0 : w.wander),
      ok("sniff", w.sniff),
      ok("trick", w.trick),
      ok("play", ctx.following ? 1.5 : 0),
      ["sleepy", ctx.following ? 0 : w.sleep],
    ],
    rand(),
  );
  if (choice === "sleepy") {
    // The panda nods off sitting up first; the others lie straight down.
    return habits.drowsy && rand() < habits.sleepAlt ? "sleep-alt" : "doze";
  }
  if (choice === "walk" && rand() < habits.zoomies) return "run";
  return choice;
}

/** The next state on its own (no pointer). */
export function nextState(current: PetState, habits: Habits, ctx: Context, rand: () => number): PetState {
  switch (current) {
    case "idle":
      return fromIdle(habits, ctx, rand);
    case "doze":
      return !habits.drowsy && rand() < habits.sleepAlt ? "sleep-alt" : "sleep";
    case "sleep-alt":
      return habits.drowsy ? "doze" : "wake";
    case "sleep":
      return "wake";
    case "wake": {
      // Up, then a stretch or a yawn.
      const next = pick<PetState>([["stretch", 2], ["yawn", 2], ["idle", 1]], rand());
      return canDo(next, ctx.animal, ctx.moves) ? next : "idle";
    }
    case "sniff":
      // Sniffs around, and sometimes follows the scent.
      return !ctx.following && canDo("walk", ctx.animal, ctx.moves) && rand() < 0.4 ? "walk" : "idle";
    default:
      return "idle";
  }
}

/** Where it stops after a walk: sniffs about, looks around, or sits. */
export function afterWalk(ctx: Context, rand: () => number): PetState {
  const next = pick<PetState>([["idle", 5], ["sniff", 3], ["glance", 2]], rand());
  return canDo(next, ctx.animal, ctx.moves) ? next : "idle";
}

/** A click: wakes it up, or it waves at you. (Frights come from error popups, `onAlert`.) */
export function onClick(current: PetState): PetState {
  return isAsleep(current) ? "wake" : "wave";
}

/** An error or warning popup appeared somewhere: a fright, unless it's mid-fright already. Paused pets sleep through it. */
export function onAlert(current: PetState, napping: boolean): PetState | null {
  if (napping || current === "scared") return null;
  return "scared";
}

/**
 * How interested it is in you right now:
 * - free: notices the pointer and decides (`notice`),
 * - follow: comes after the pointer, until `until`,
 * - watch: not in the mood, just turns its head, until `until`,
 * - ignore: had enough, does its own thing, until `until`.
 */
export type Attention = { mode: "free" } | { mode: "follow" | "watch" | "ignore"; until: number };

/** How long a pet that wasn't curious just watches before it might come over after all. */
export const WATCH_FOR: Span = [5_000, 20_000];

/** Ends attention that has run out: after following, it goes off to do its own thing. */
export function settle(att: Attention, now: number, habits: Habits, rand: () => number): Attention {
  if (att.mode === "free" || now < att.until) return att;
  if (att.mode === "follow") return { mode: "ignore", until: now + between(habits.bored, rand()) };
  return { mode: "free" };
}

/**
 * The pointer moves near it while you're on the desktop: curious pets come
 * over for a while, the rest watch. With an app in front nothing changes
 * (it only looks).
 */
export function notice(att: Attention, now: number, habits: Habits, rand: () => number, onDesktop: boolean): Attention {
  const a = settle(att, now, habits, rand);
  if (a.mode !== "free" || !onDesktop) return a;
  if (rand() < habits.curiosity) return { mode: "follow", until: now + between(habits.follow, rand()) };
  return { mode: "watch", until: now + between(WATCH_FOR, rand()) };
}

/** You clicked or petted it: it comes along with you for a while, even if it was ignoring you. */
export function engage(att: Attention, now: number, habits: Habits, rand: () => number): Attention {
  const until = now + between(habits.follow, rand());
  return { mode: "follow", until: att.mode === "follow" ? Math.max(att.until, until) : until };
}

export type PointerMove = "follow" | "chase" | "look" | null;

/** What a moving pointer makes it do: sleeping pets and pets mid-reaction carry on. */
export function onPointerMove(current: PetState, att: Attention, habits: Habits, ctx: Context, onDesktop: boolean): PointerMove {
  if (!SETTLED.has(current)) return null;
  if (att.mode === "ignore") return null;
  if (att.mode === "follow" && onDesktop) {
    if (habits.chases) return "chase";
    if (canDo("walk", ctx.animal, ctx.moves)) return "follow";
  }
  // Out on a walk of its own it doesn't stop to look.
  if (current === "walk" || current === "run") return null;
  return canDo("look", ctx.animal, ctx.moves) ? "look" : null;
}

/** How far around itself (base px) a pet notices the pointer. */
export const NOTICE_MARGIN = 160;

/** Whether the pointer is close enough to notice: within NOTICE_MARGIN of the pet's frame. */
export function inReach(petX: number, petTop: number, size: number, px: number, py: number): boolean {
  return px >= petX - NOTICE_MARGIN && px <= petX + size + NOTICE_MARGIN && py >= petTop - NOTICE_MARGIN && py <= petTop + size + NOTICE_MARGIN;
}

/** Within this many base px of the pointer it stops and looks up at it. */
export const FOLLOW_NEAR = 56;
/** Further than this it runs. */
export const RUN_FROM = 320;

/**
 * Following: walk or run toward the pointer (x, from the pet's middle), and
 * stop just short of it to look. `goal` is where its middle should end up.
 */
export function followStep(petX: number, pointerX: number, current: PetState, habits: Habits): { state: "walk" | "run" | "look"; goal: number | null } {
  const d = pointerX - petX;
  const far = Math.abs(d);
  const moving = current === "walk" || current === "run";
  if (far < (moving ? FOLLOW_NEAR * 0.5 : FOLLOW_NEAR)) return { state: "look", goal: null };
  const goal = pointerX - Math.sign(d) * FOLLOW_NEAR * 0.4;
  const run = habits.runStep > 0 && far > (current === "run" ? RUN_FROM * 0.6 : RUN_FROM);
  return { state: run ? "run" : "walk", goal };
}

/**
 * Somewhere to wander to (the pet's left edge, base px): back toward home
 * now and then, otherwise a stroll either way, staying in [min, max].
 */
export function wanderTarget(x: number, home: number, range: { min: number; max: number }, rand: () => number, reach = 420): number {
  const clamp = (v: number) => Math.round(Math.max(range.min, Math.min(range.max, v)));
  if (rand() < 0.35) return clamp(home + (rand() - 0.5) * 80);
  let dir = rand() < 0.5 ? -1 : 1;
  const step = 60 + rand() * reach;
  // Turn around at the edges.
  if (x + dir * step > range.max || x + dir * step < range.min) dir = -dir;
  return clamp(x + dir * step);
}

/**
 * Which look pose (column) faces the pointer. dx/dy: pointer minus the pet's
 * head, in widget pixels; dir: which way the pet faces.
 * Columns: 0 ahead, 1 up and ahead, 2 up, 3 at the viewer, 4 down and ahead,
 * 5 down at its feet, 6 back over its shoulder, 7 up and back.
 */
export function lookColumn(dx: number, dy: number, dir: 1 | -1, near = 36): number {
  if (Math.hypot(dx, dy) < near) return 3;
  const deg = (Math.atan2(-dy, dx * dir) * 180) / Math.PI; // 0 ahead, 90 up, 180 behind, -90 down
  if (deg >= -30 && deg < 25) return 0;
  if (deg >= 25 && deg < 70) return 1;
  if (deg >= 70 && deg < 110) return 2;
  if (deg >= 110 && deg < 155) return 7;
  if (deg >= 155 || deg < -150) return 6;
  if (deg >= -150 && deg < -70) return 5;
  return 4;
}

/** Rubbing: the pointer changes direction this many times within RUB_WINDOW. */
export const RUB_TURNS = 4;
export const RUB_WINDOW = 1500;

/**
 * Tracks pointer direction changes over the pet. Returns the updated turn
 * times and whether that counts as a rub (pets love that).
 */
export function trackRub(turns: number[], now: number): { turns: number[]; rubbed: boolean } {
  const recent = [...turns, now].filter((t) => now - t <= RUB_WINDOW);
  return recent.length >= RUB_TURNS ? { turns: [], rubbed: true } : { turns: recent, rubbed: false };
}

/** Moves `from` toward `to` by at most `step`. */
export function approach(from: number, to: number, step: number): number {
  if (Math.abs(to - from) <= step) return to;
  return from + Math.sign(to - from) * step;
}
