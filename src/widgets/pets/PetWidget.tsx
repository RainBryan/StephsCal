import { t } from "../../i18n";
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { useInteraction } from "../interaction";
import { opt, widgetRegistry, type WidgetProps } from "../registry";
import {
  afterWalk,
  approach,
  between,
  engage,
  followStep,
  HABITS,
  inReach,
  isAsleep,
  isPetAnimal,
  lookColumn,
  MOVES_ROW,
  MOVING,
  nextState,
  notice,
  onAlert,
  onClick,
  onPointerMove,
  ONE_SHOT,
  PET_FPS,
  PET_NAMES,
  pick,
  rowOf,
  settle,
  SETTLED,
  standIn,
  stateDuration,
  trackRub,
  wanderTarget,
  type Attention,
  type Context,
  type PetAnimal,
  type PetState,
} from "./behavior";
import { usePause } from "../../lib/pause";
import { followSlots } from "./followers";
import { subscribeAlerts, subscribePointer } from "./pointer";

// Sprite sheets: assets/pets/<animal>.png (8 x 10 frames of 64 px), the
// optional <animal>-moves.png (8 x 8: walking, running, greeting, ...), and
// the cat's rolling yarn ball (cat-yarn.png, 8 frames of 32 px). See
// behavior.ts and docs/pet-sprite-prompts.md.
const SHEETS = import.meta.glob("../../../assets/pets/*.png", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const sheetUrl = (file: string) => Object.entries(SHEETS).find(([path]) => path.endsWith(`/${file}.png`))?.[1];
const YARN_URL = sheetUrl("cat-yarn");

/** Shown size of one frame, in base (unscaled) widget pixels: 64 px art at 2x. */
const SPRITE = 128;
const COLS = 8;
const ROWS = 10;
const MOVES_ROWS = 8;
/** The yarn ball: 32 px frames at 2x, and how fast it rolls (base px per frame). */
const YARN = 64;
const YARN_STEP = 16;
const YARN_FPS = 12;
/** How long the yarn stays out after the pointer stops. */
const YARN_HOLD: readonly [number, number] = [4_000, 9_000];
/** How far to either side of the pointer a following pet may settle (base px). */
const SPOT_SPREAD = 90;
/** Pointer moves older than this don't count as "you're here". */
const RECENT = 4_000;

interface Floater {
  id: number;
  x: number;
  delay: number;
}

interface Yarn {
  x: number;
  target: number;
  frame: number;
  dir: 1 | -1;
}

/** Where the pointer was, in base px from the pet area's top-left. */
interface Seen {
  x: number;
  y: number;
  desktop: boolean;
  at: number;
}

interface Range {
  min: number;
  max: number;
}

const clamp = (v: number, r: Range) => Math.round(Math.max(r.min, Math.min(r.max, v)));

/** Looking around on its own: mostly ahead, at you, or back over its shoulder. */
const glanceColumn = () => pick([[0, 3], [1, 1], [2, 1], [3, 2], [4, 1], [5, 1], [6, 2], [7, 1]], Math.random());

/** #17: a little animal that roams, naps, plays, follows your pointer for a while and reacts to clicks. */
export function PetWidget({ options, size, settings }: WidgetProps) {
  const def = widgetRegistry["pet"];
  const rawAnimal = opt<string>(def, options, "animal");
  const animal: PetAnimal = isPetAnimal(rawAnimal) ? rawAnimal : "panda";
  const habits = HABITS[animal];
  const name = opt<string>(def, options, "name");
  const bodyUrl = sheetUrl(animal);
  const movesUrl = sheetUrl(`${animal}-moves`);
  const moves = Boolean(movesUrl);
  const { interactive } = useInteraction();
  // Performance settings: how many pets follow you at once, and how smoothly they move.
  const limit = settings.general.petsAtOnce ?? 1;
  const pause = usePause();
  // Paused (full screen, covered, away, battery saver): it falls asleep, then stops.
  const napping = pause.pets;
  const level = pause.light ? "light" : (settings.general.petAnimation ?? "normal");
  // Light plays fewer frames a second; walking takes longer strides so its speed stays the same.
  const fpsScale = level === "light" ? 0.6 : 1;
  const [petId] = useState(() => Math.random().toString(36).slice(2));

  const area = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(0);
  // Where it lives along its widget (0..1): a random spot in a row, so pets in one row spread out.
  const [homeAt] = useState(() => (size === "row" ? 0.1 + Math.random() * 0.8 : 0.5));
  const [state, setState] = useState<PetState>("idle");
  const [frame, setFrame] = useState(0);
  // Left edge of the pet; null = at home.
  const [xPos, setX] = useState<number | null>(null);
  const [dir, setDir] = useState<1 | -1>(() => (Math.random() < 0.5 ? 1 : -1));
  const [look, setLook] = useState(3);
  const [lookStamp, setLookStamp] = useState(0);
  // Bumped on every new state, so its timer restarts even when the state repeats (idle after idle).
  const [turn, setTurn] = useState(0);
  const [yarn, setYarn] = useState<Yarn | null>(null);
  const [hearts, setHearts] = useState<Floater[]>([]);
  const [hovered, setHovered] = useState(false);
  const [att, setAtt] = useState<Attention>({ mode: "free" });
  const attRef = useRef<Attention>(att);
  const goal = useRef<number | null>(null);
  const pointer = useRef<Seen | null>(null);
  // Where it likes to be next to the pointer (base px), so pets following you don't pile up.
  const spot = useRef(0);
  const yarnStamp = useRef(0);
  const rub = useRef<{ turns: number[]; lastX: number | null; lastDir: number }>({ turns: [], lastX: null, lastDir: 0 });

  const maxX = Math.max(0, width - SPRITE);
  const home = Math.round(maxX * homeAt);
  // It goes anywhere in its widget: a row is as wide as its screen.
  const range: Range = { min: 0, max: maxX };
  const x: number | null = width ? clamp(xPos ?? home, range) : null;

  // The latest values, for timers and the pointer handler (they outlive renders).
  const live = useRef({ state, x, dir, height, yarn, range, home });
  live.current = { state, x, dir, height, yarn, range, home };
  const ctx = (a: Attention = attRef.current): Context => ({ animal, moves, following: a.mode === "follow" });

  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setWidth(el.clientWidth);
      setHeight(el.clientHeight);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const setAttention = (a: Attention) => {
    if (a.mode === "follow" && attRef.current.mode !== "follow") spot.current = Math.round((Math.random() - 0.5) * 2 * SPOT_SPREAD);
    if (a.mode !== "follow") followSlots.release(petId);
    attRef.current = a;
    setAtt(a);
  };

  // Another pet took its place following you (only so many at once): it goes off on its own.
  const letGo = () => {
    const a: Attention = { mode: "ignore", until: Date.now() + between(habits.bored, Math.random()) };
    attRef.current = a;
    setAtt(a);
    setYarn(null);
  };
  useEffect(() => () => followSlots.release(petId), [petId]);

  /** Starts following you, if there's a free place (or, `force`, by taking the longest follower's). */
  const startFollowing = (a: Attention, force = false) => {
    if (a.mode !== "follow" || !followSlots.claim(petId, limit, letGo, force)) return false;
    setAttention(a);
    return true;
  };

  /** Plays a state (or its stand-in when there's no art for it). */
  const play = (next: PetState) => {
    const s = standIn(next, animal, moves) ?? "idle";
    if (s === "glance") setLook(glanceColumn());
    setState(s);
    setFrame(0);
    setTurn((t) => t + 1);
  };

  /** Off for a stroll (or a dash). */
  const wander = (how: "walk" | "run") => {
    const cur = live.current;
    if (cur.x === null) return play("idle");
    const to = wanderTarget(cur.x, cur.home, cur.range, Math.random, how === "run" ? 800 : 420);
    if (Math.abs(to - cur.x) < 12) return play("idle");
    goal.current = to;
    setDir(to > cur.x ? 1 : -1);
    play(how);
  };

  /** What it does when the current state is over. */
  const advance = () => {
    const cur = live.current;
    if (MOVING.has(cur.state)) {
      goal.current = null;
      return play(afterWalk(ctx(), Math.random));
    }
    const next = nextState(cur.state, habits, ctx(), Math.random);
    if (next === "walk" || next === "run") return wander(next);
    play(next);
  };

  // Change what it's doing every so often, by its own habits; walks end when it gets there.
  const resting = napping && (state === "sleep" || state === "sleep-alt");
  useEffect(() => {
    if (resting) return;
    const ms = MOVING.has(state) ? between(state === "chase" ? [6_000, 10_000] : [20_000, 30_000], Math.random()) : stateDuration(state, Math.random(), habits);
    if (ms === null) return;
    const t = window.setTimeout(advance, ms);
    return () => window.clearTimeout(t);
  }, [state, habits, lookStamp, turn, resting]);

  const arrive = () => {
    goal.current = null;
    const p = pointer.current;
    if (attRef.current.mode === "follow" && p && Date.now() - p.at < RECENT) return lookAt(p);
    play(afterWalk(ctx(), Math.random));
  };

  const stepToGoal = (step: number) => {
    const cur = live.current;
    const g = goal.current === null ? null : clamp(goal.current, cur.range);
    if (cur.x === null || g === null) return advance();
    const nx = approach(cur.x, g, step);
    if (g !== cur.x) setDir(g > cur.x ? 1 : -1);
    setX(nx);
    if (nx === g) arrive();
  };

  // Animate: a few frames a second. One-shots stop on their last frame; look poses are stills.
  const fps = PET_FPS[state] * fpsScale;
  useEffect(() => {
    if (resting || !fps || (ONE_SHOT.has(state) && frame >= COLS - 1)) return;
    const t = window.setTimeout(() => {
      setFrame((f) => (ONE_SHOT.has(state) ? Math.min(COLS - 1, f + 1) : (f + 1) % COLS));
      if (state === "chase") runToYarn();
      else if (state === "walk") stepToGoal(habits.walkStep / fpsScale);
      else if (state === "run") stepToGoal(habits.runStep / fpsScale);
    }, 1000 / fps);
    return () => window.clearTimeout(t);
  }, [frame, state, fps, resting]);

  // Paused: lie down and sleep (then everything stops). Back again: wake up with a stretch or a yawn.
  const wasNapping = useRef(false);
  useEffect(() => {
    if (napping) {
      goal.current = null;
      setYarn(null);
      if (attRef.current.mode !== "free") setAttention({ mode: "free" });
      if (!isAsleep(state) && !ONE_SHOT.has(state)) play("doze");
    } else if (wasNapping.current && isAsleep(state)) {
      play("wake");
    }
    wasNapping.current = napping;
  }, [napping, state]);

  // Looking around on its own: a new pose every second or so.
  useEffect(() => {
    if (state !== "glance") return;
    const t = window.setTimeout(() => setLook(glanceColumn()), between([600, 1_600], Math.random()));
    return () => window.clearTimeout(t);
  }, [state, look]);

  // Where the cat stops to bat at the yarn: its front paws just reach the ball.
  const reachFor = (y: Yarn, from: number) => {
    const right = y.x + YARN / 2 >= from + SPRITE / 2;
    const spot = right ? y.target - SPRITE * 0.62 : y.target + YARN - SPRITE * 0.38;
    return { spot: clamp(spot, live.current.range), facing: (right ? 1 : -1) as 1 | -1 };
  };

  const runToYarn = () => {
    const { x: cx, yarn: y } = live.current;
    if (cx === null || !y) return advance();
    const { spot, facing } = reachFor(y, cx);
    const nx = approach(cx, spot, habits.runStep / fpsScale);
    setDir(nx === cx ? facing : (Math.sign(spot - cx) as 1 | -1));
    setX(nx);
    if (nx === spot && y.x === y.target) {
      setDir(facing);
      play("pounce");
    }
  };

  // The yarn ball rolls after the pointer.
  useEffect(() => {
    if (!yarn || yarn.x === yarn.target) return;
    const t = window.setTimeout(() => {
      setYarn((y) => {
        if (!y) return y;
        const nx = approach(y.x, y.target, YARN_STEP);
        const d = Math.sign(y.target - y.x) as 1 | -1;
        return { ...y, x: nx, dir: d || y.dir, frame: (y.frame + 1) % COLS };
      });
    }, 1000 / YARN_FPS);
    return () => window.clearTimeout(t);
  }, [yarn]);

  // Put the yarn away a while after the pointer stops.
  useEffect(() => {
    if (!yarn) return;
    const hold = between(YARN_HOLD, Math.random());
    const t = window.setTimeout(() => {
      if (Date.now() - yarnStamp.current >= hold && live.current.state !== "chase") setYarn(null);
    }, hold);
    return () => window.clearTimeout(t);
  }, [yarn]);

  /** Turns its head toward the pointer (and, when it's following you, turns round to face it). */
  const lookAt = (p: Seen) => {
    const cur = live.current;
    if (cur.x === null) return;
    let facing = cur.dir;
    const dx = p.x - (cur.x + SPRITE / 2);
    if (attRef.current.mode === "follow" && dx * facing < -SPRITE * 0.4) {
      facing = (facing * -1) as 1 | -1;
      setDir(facing);
    }
    setLook(lookColumn(dx, p.y - (cur.height - SPRITE * 0.62), facing, SPRITE * 0.3));
    setLookStamp(Date.now());
    if (cur.state !== "look") {
      setState("look");
      setFrame(0);
    }
  };

  const followTo = (p: Seen) => {
    const cur = live.current;
    if (cur.x === null) return;
    const f = followStep(cur.x + SPRITE / 2, p.x + spot.current, cur.state, habits);
    const g = f.goal === null ? null : clamp(f.goal - SPRITE / 2, cur.range);
    if (g === null || Math.abs(g - cur.x) < 4) {
      goal.current = null;
      return lookAt(p);
    }
    goal.current = g;
    setDir(g > cur.x ? 1 : -1);
    if (cur.state !== f.state) play(f.state);
  };

  const chaseYarn = (p: Seen) => {
    const cur = live.current;
    if (cur.x === null) return;
    yarnStamp.current = Date.now();
    const target = clamp(p.x - YARN / 2, { min: cur.range.min, max: cur.range.max + SPRITE - YARN });
    const y: Yarn = cur.yarn ? { ...cur.yarn, target } : { x: target, target, frame: 0, dir: 1 };
    setYarn(y);
    live.current.yarn = y;
    // Only set off when the ball is out of reach.
    if (cur.state !== "chase" && Math.abs(reachFor(y, cur.x).spot - cur.x) > 24) play("chase");
  };

  /** Reacts to where the pointer is: notices you, follows, chases or looks. */
  const respond = () => {
    const cur = live.current;
    const p = pointer.current;
    if (!p || cur.x === null || napping || isAsleep(cur.state) || ONE_SHOT.has(cur.state)) return;
    // Only so many pets interact with you at once; the others carry on with their own thing.
    if (followSlots.full(petId, limit)) return;
    // The canvas hears the pointer near any pet: only a pet it's near (or one following it) reacts.
    if (attRef.current.mode !== "follow" && !inReach(cur.x, cur.height - SPRITE, SPRITE, p.x, p.y)) return;
    const now = Date.now();
    const a = notice(attRef.current, now, habits, Math.random, p.desktop);
    if (a !== attRef.current) {
      if (a.mode === "follow") {
        // No free place to follow you: it leaves you be.
        if (!startFollowing(a)) return;
        // It's noticed you and comes over: a little hello first.
        goal.current = null;
        return play("greet");
      }
      setAttention(a);
    }
    const what = onPointerMove(cur.state, a, habits, ctx(a), p.desktop);
    if (what === "look") lookAt(p);
    else if (what === "follow") followTo(p);
    else if (what === "chase") chaseYarn(p);
  };

  // Watch the pointer.
  useEffect(() => {
    if (!interactive) return;
    return subscribePointer((p) => {
      const el = area.current;
      if (!el || !el.clientWidth) return;
      if (!p) return void (pointer.current = null);
      const box = el.getBoundingClientRect();
      const k = box.width / el.clientWidth || 1;
      pointer.current = { x: (p.x - box.left) / k, y: (p.y - box.top) / k, desktop: p.desktop, at: Date.now() };
      respond();
    });
  }, [interactive, habits, animal, moves]);

  // Done with a reaction while it's with you: back to you.
  useEffect(() => {
    const p = pointer.current;
    if (state === "idle" && attRef.current.mode === "follow" && p && Date.now() - p.at < RECENT) respond();
  }, [state]);

  // Attention runs out: after following, it wanders off and does its own thing for a while.
  useEffect(() => {
    if (att.mode === "free") return;
    const t = window.setTimeout(() => {
      const was = attRef.current;
      setAttention(settle(was, Date.now(), habits, Math.random));
      if (was.mode !== "follow") return;
      setYarn(null);
      if (!SETTLED.has(live.current.state) && !MOVING.has(live.current.state)) return;
      const off = pick<PetState>([["yawn", 1], ["walk", 2], ["sniff", 1], ["idle-alt", 1]], Math.random());
      if (off === "walk" && moves) wander("walk");
      else play(off);
    }, Math.max(0, att.until - Date.now()) + 50);
    return () => window.clearTimeout(t);
  }, [att, habits, moves]);

  const floatHearts = (count: number) => {
    const base = Date.now();
    const made = Array.from({ length: count }, (_, i) => ({
      id: base + i,
      x: (x ?? 0) + SPRITE / 2 + (Math.random() * 36 - 18),
      delay: i * 160,
    }));
    setHearts((h) => [...h.slice(-6), ...made]);
    window.setTimeout(() => setHearts((h) => h.filter((heart) => heart.id < base || heart.id >= base + count)), 1600 + count * 160);
  };

  // Rubbing (quick back-and-forth over it): hearts, and it sticks with you for a while.
  const move = (e: MouseEvent<HTMLDivElement>) => {
    const r = rub.current;
    if (r.lastX !== null) {
      const d = Math.sign(e.clientX - r.lastX);
      if (d !== 0 && r.lastDir !== 0 && d !== r.lastDir) {
        const t = trackRub(r.turns, Date.now());
        r.turns = t.turns;
        if (t.rubbed && !isAsleep(state)) {
          goal.current = null;
          if (!habits.chases) play("happy");
          floatHearts(3);
          startFollowing(engage(attRef.current, Date.now(), habits, Math.random), true);
        }
      }
      if (d !== 0) r.lastDir = d;
    }
    r.lastX = e.clientX;
  };

  const leave = () => {
    setHovered(false);
    rub.current = { turns: [], lastX: null, lastDir: 0 };
  };

  const click = (e: MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    goal.current = null;
    play(onClick(state));
    // Saying hi makes it want to come along with you.
    if (!napping) startFollowing(engage(attRef.current, Date.now(), habits, Math.random), true);
  };

  // An error popup somewhere: it jumps with fright (asleep or not).
  const startled = useRef(() => undefined as void);
  startled.current = () => {
    const next = onAlert(live.current.state, napping);
    if (!next) return;
    goal.current = null;
    play(next);
  };
  useEffect(() => subscribeAlerts(() => startled.current()), []);

  const row = rowOf(state, animal);
  const onMoves = row >= MOVES_ROW && moves;
  const col = state === "look" || state === "glance" ? look : frame;
  const frameAt = (sheetRow: number) => `${-col * SPRITE}px ${-sheetRow * SPRITE}px`;
  const handlers = interactive ? { onMouseEnter: () => setHovered(true), onMouseMove: move, onMouseLeave: leave, onClick: click } : {};
  const label = name || t(PET_NAMES[animal]);
  // Rust reports the pointer near it (or anywhere on the screen while it's following you).
  const watch = interactive && !napping && !isAsleep(state) && att.mode !== "ignore" ? (att.mode === "follow" ? "screen" : "1") : undefined;
  // Smooth: glide between steps instead of hopping a few pixels at a time.
  const glide = level === "smooth" && MOVING.has(state) && fps ? `left ${Math.round(1000 / fps)}ms linear` : undefined;
  const doing: Record<PetState, string> = {
    idle: "sitting",
    "idle-alt": "playing",
    doze: "falling asleep",
    sleep: "asleep",
    "sleep-alt": "asleep",
    wake: "waking up",
    scared: "startled",
    wave: "waving",
    look: "watching your pointer",
    glance: "looking around",
    chase: "chasing yarn",
    happy: "happy",
    pounce: "pouncing",
    walk: "walking",
    run: "running",
    greet: "saying hello",
    play: "playing",
    sniff: "sniffing around",
    stretch: "stretching",
    yawn: "yawning",
    trick: "showing off",
  };

  return (
    <div className={`pet pet-${size}`}>
      <div className="pet-area" ref={area}>
        <div className="pet-shadow" style={{ left: (x ?? 0) + SPRITE * 0.25, width: SPRITE * 0.5, transition: glide }} />
        {yarn && YARN_URL && (
          <span
            className="pet-yarn"
            aria-hidden
            style={{
              left: yarn.x,
              width: YARN,
              height: YARN,
              backgroundImage: `url(${YARN_URL})`,
              backgroundSize: `${COLS * YARN}px ${YARN}px`,
              backgroundPosition: `${-yarn.frame * YARN}px 0`,
              transform: yarn.dir === -1 ? "scaleX(-1)" : undefined,
            }}
          />
        )}
        {bodyUrl && (
          <div
            className={`pet-sprite${interactive ? " clickable" : ""}`}
            data-hit={interactive ? "1" : undefined}
            data-watch={watch}
            role="img"
            aria-label={`${label}, ${doing[state]}`}
            style={{ left: x ?? 0, width: SPRITE, height: SPRITE, transform: dir === -1 ? "scaleX(-1)" : undefined, transition: glide }}
            {...handlers}
          >
            {/* Both sheets stay loaded, so switching between them never flickers. */}
            <span
              style={{
                backgroundImage: `url(${bodyUrl})`,
                backgroundSize: `${COLS * SPRITE}px ${ROWS * SPRITE}px`,
                backgroundPosition: onMoves ? "0 0" : frameAt(row),
                visibility: onMoves ? "hidden" : undefined,
              }}
            />
            {movesUrl && (
              <span
                style={{
                  backgroundImage: `url(${movesUrl})`,
                  backgroundSize: `${COLS * SPRITE}px ${MOVES_ROWS * SPRITE}px`,
                  backgroundPosition: onMoves ? frameAt(row - MOVES_ROW) : "0 0",
                  visibility: onMoves ? undefined : "hidden",
                }}
              />
            )}
          </div>
        )}
        {name && hovered && (
          <div className="pet-name" style={{ left: (x ?? 0) + SPRITE / 2 }}>
            {name}
          </div>
        )}
        {hearts.map((h) => (
          <span key={h.id} className="pet-heart" style={{ left: h.x, animationDelay: `${h.delay}ms` }} aria-hidden>
            <svg width="14" height="12" viewBox="0 0 7 6" shapeRendering="crispEdges">
              <path d="M1 0h2v1h1V0h2v1h1v2H6v1H5v1H4v1H3V5H2V4H1V3H0V1h1z" fill="#f06292" />
            </svg>
          </span>
        ))}
      </div>
    </div>
  );
}
