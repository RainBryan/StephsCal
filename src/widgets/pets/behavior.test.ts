import { describe, expect, it } from "vitest";
import {
  afterWalk,
  approach,
  canDo,
  engage,
  followStep,
  FOLLOW_NEAR,
  HABITS,
  inReach,
  isAsleep,
  lookColumn,
  MOVES_ROW,
  nextState,
  notice,
  onAlert,
  onClick,
  onPointerMove,
  ONE_SHOT,
  PET_ANIMALS,
  PET_FPS,
  PET_STATES,
  pick,
  rowOf,
  RUN_FROM,
  settle,
  standIn,
  stateDuration,
  trackRub,
  wanderTarget,
  type Attention,
  type Context,
} from "./behavior";

const { panda, otter, cat, yorkie } = HABITS;

/** Random numbers from a list, then 0.5 forever. */
const rolls = (...values: number[]) => {
  const left = [...values];
  return () => (left.length ? (left.shift() as number) : 0.5);
};
const full = (animal: Context["animal"], following = false): Context => ({ animal, moves: true, following });
const bare = (animal: Context["animal"]): Context => ({ animal, moves: false, following: false });

describe("pet sheets", () => {
  it("has a row for every state: 10 on the main sheet, 8 on the moves sheet", () => {
    for (const a of PET_ANIMALS) {
      const rows = new Set(PET_STATES.filter((s) => canDo(s, a, true)).map((s) => rowOf(s, a)));
      expect([...rows].filter((r) => r < MOVES_ROW).length).toBe(10);
      expect([...rows].filter((r) => r >= MOVES_ROW).length).toBe(8);
    }
    // The cat's look poses are where the others have a trick.
    expect(rowOf("look", "cat")).toBe(17);
    expect(rowOf("trick", "yorkie")).toBe(17);
    expect(rowOf("look", "yorkie")).toBe(8);
  });

  it("without a moves sheet it skips what it has no art for", () => {
    expect(canDo("walk", "otter", false)).toBe(false);
    expect(canDo("look", "otter", false)).toBe(true);
    expect(canDo("look", "cat", false)).toBe(false);
    expect(canDo("chase", "cat", false)).toBe(true);
    expect(canDo("trick", "cat", true)).toBe(false);
    expect(standIn("greet", "otter", false)).toBe("wave");
    expect(standIn("play", "otter", false)).toBe("happy");
    expect(standIn("sniff", "otter", false)).toBe(null);
    expect(standIn("sniff", "otter", true)).toBe("sniff");
  });
});

describe("pet behavior", () => {
  it("never waits a set time: durations depend on the roll", () => {
    for (const s of ["idle", "idle-alt", "glance", "look", "sniff", "sleep"] as const) {
      expect(stateDuration(s, 0, otter)).not.toBe(stateDuration(s, 1, otter));
    }
    // One-shots play all 8 frames; walks end when it gets there.
    expect(stateDuration("wave", 0.3, otter)).toBe(Math.round((9.5 / PET_FPS.wave) * 1000));
    expect(stateDuration("walk", 0.3, otter)).toBe(null);
  });

  it("picks by weight", () => {
    expect(pick([["a", 1], ["b", 1]], 0.2)).toBe("a");
    expect(pick([["a", 1], ["b", 1]], 0.7)).toBe("b");
    expect(pick([["a", 0], ["b", 1]], 0.1)).toBe("b");
  });

  it("does its own thing from idle, by its habits", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) seen.add(nextState("idle", yorkie, full("yorkie"), Math.random));
    for (const s of ["idle", "idle-alt", "glance", "walk", "sniff", "trick", "doze"]) expect(seen).toContain(s);
    // Without the moves sheet it never sets off.
    for (let i = 0; i < 200; i++) expect(["walk", "run", "sniff", "trick"]).not.toContain(nextState("idle", yorkie, bare("yorkie"), Math.random));
  });

  it("while following you it doesn't nap or wander off", () => {
    for (let i = 0; i < 200; i++) {
      expect(["doze", "sleep-alt", "walk", "run", "glance"]).not.toContain(nextState("idle", otter, full("otter", true), Math.random));
    }
  });

  it("the panda never dashes about; the otter sometimes does", () => {
    const walks = (h: typeof panda, animal: Context["animal"]) => {
      const out = new Set<string>();
      for (let i = 0; i < 400; i++) out.add(nextState("idle", h, full(animal), Math.random));
      return out;
    };
    expect(walks(panda, "panda")).not.toContain("run");
    expect(walks(otter, "otter")).toContain("run");
  });

  it("the panda may drool sitting up first, then tips over flat asleep", () => {
    // Weights: rest 3, alt 3, glance 2, wander 1, sniff 0.5, trick 0.7, sleep 2.5 (of 12.7).
    const sleepy = 0.99;
    expect(nextState("idle", panda, full("panda"), rolls(sleepy, 0.1))).toBe("sleep-alt");
    expect(nextState("idle", panda, full("panda"), rolls(sleepy, 0.9))).toBe("doze");
    expect(nextState("sleep-alt", panda, full("panda"), rolls())).toBe("doze");
    expect(nextState("doze", panda, full("panda"), rolls(0.1))).toBe("sleep");
    expect(stateDuration("sleep-alt", 0.5, panda)!).toBeLessThan(stateDuration("sleep-alt", 0.5, otter)!);
  });

  it("other pets lie down, then sleep one of two ways and wake with a stretch or a yawn", () => {
    expect(nextState("doze", otter, full("otter"), rolls(0.1))).toBe("sleep-alt");
    expect(nextState("doze", otter, full("otter"), rolls(0.9))).toBe("sleep");
    expect(nextState("sleep", otter, full("otter"), rolls())).toBe("wake");
    expect(nextState("sleep-alt", cat, full("cat"), rolls())).toBe("wake");
    expect(nextState("wake", otter, full("otter"), rolls(0.1))).toBe("stretch");
    expect(nextState("wake", otter, full("otter"), rolls(0.5))).toBe("yawn");
    expect(nextState("wake", otter, bare("otter"), rolls(0.1))).toBe("idle");
    for (const s of ["doze", "wake", "stretch", "yawn", "greet", "play", "trick"] as const) expect(ONE_SHOT.has(s)).toBe(true);
  });

  it("after a walk it sniffs about, looks around or sits", () => {
    expect(afterWalk(full("yorkie"), rolls(0.1))).toBe("idle");
    expect(afterWalk(full("yorkie"), rolls(0.6))).toBe("sniff");
    expect(afterWalk(full("yorkie"), rolls(0.95))).toBe("glance");
  });

  it("clicks wake it up or make it wave; error popups give it a fright", () => {
    expect(onClick("sleep")).toBe("wake");
    expect(onClick("sleep-alt")).toBe("wake");
    expect(onClick("idle")).toBe("wave");
    expect(onClick("look")).toBe("wave");
    expect(onAlert("idle", false)).toBe("scared");
    expect(onAlert("sleep", false)).toBe("scared");
    expect(onAlert("scared", false)).toBe(null);
    expect(onAlert("sleep", true)).toBe(null);
    expect(isAsleep("doze")).toBe(true);
  });
});

describe("pet attention", () => {
  const free: Attention = { mode: "free" };

  it("on the desktop a curious pet comes over, for a random while", () => {
    const a = notice(free, 1000, yorkie, rolls(0.1, 0), true);
    expect(a).toEqual({ mode: "follow", until: 1000 + yorkie.follow[0] });
    const b = notice(free, 1000, yorkie, rolls(0.1, 1), true);
    expect(b).toEqual({ mode: "follow", until: 1000 + yorkie.follow[1] });
    // Not in the mood: it only watches, and decides again later.
    expect(notice(free, 1000, yorkie, rolls(0.95, 0), true).mode).toBe("watch");
    // The lazy panda mostly just watches.
    expect(notice(free, 1000, panda, rolls(0.5), true).mode).toBe("watch");
  });

  it("with an app in front it doesn't come over", () => {
    expect(notice(free, 1000, yorkie, rolls(0.01), false)).toBe(free);
  });

  it("after following it goes off on its own, then may notice you again", () => {
    const following: Attention = { mode: "follow", until: 5000 };
    expect(settle(following, 4000, otter, rolls())).toBe(following);
    const off = settle(following, 5000, otter, rolls(0));
    expect(off).toEqual({ mode: "ignore", until: 5000 + otter.bored[0] });
    // Ignoring you: the pointer changes nothing until that runs out.
    expect(notice(off, 6000, otter, rolls(0.01), true)).toBe(off);
    expect(settle(off, off.mode === "ignore" ? off.until : 0, otter, rolls())).toEqual(free);
  });

  it("clicking or petting it makes it come along, even when it was ignoring you", () => {
    const ignoring: Attention = { mode: "ignore", until: 99_000 };
    expect(engage(ignoring, 1000, cat, rolls(0)).mode).toBe("follow");
    // It never cuts a follow short.
    expect(engage({ mode: "follow", until: 90_000 }, 1000, cat, rolls(0))).toEqual({ mode: "follow", until: 90_000 });
  });

  it("follows, chases yarn or looks, by its habits and what it's doing", () => {
    const following: Attention = { mode: "follow", until: 9e9 };
    expect(onPointerMove("idle", following, otter, full("otter", true), true)).toBe("follow");
    expect(onPointerMove("walk", following, otter, full("otter", true), true)).toBe("follow");
    expect(onPointerMove("idle", following, cat, full("cat", true), true)).toBe("chase");
    // No walking art: it turns its head instead.
    expect(onPointerMove("idle", following, otter, bare("otter"), true)).toBe("look");
    // An app has focus: it only looks.
    expect(onPointerMove("idle", following, otter, full("otter", true), false)).toBe("look");
    expect(onPointerMove("idle", { mode: "watch", until: 9e9 }, panda, full("panda"), true)).toBe("look");
    // Out on its own walk, ignoring you, asleep or mid-reaction: carries on.
    expect(onPointerMove("walk", { mode: "free" }, otter, full("otter"), true)).toBe(null);
    expect(onPointerMove("idle", { mode: "ignore", until: 9e9 }, otter, full("otter"), true)).toBe(null);
    expect(onPointerMove("sleep", following, otter, full("otter", true), true)).toBe(null);
    expect(onPointerMove("wave", following, otter, full("otter", true), true)).toBe(null);
  });
});

describe("pet movement", () => {
  it("walks to the pointer, runs when it's far, and stops just short to look", () => {
    expect(followStep(500, 500 + FOLLOW_NEAR / 2, "idle", otter)).toEqual({ state: "look", goal: null });
    const near = followStep(500, 700, "idle", otter);
    expect(near.state).toBe("walk");
    expect(near.goal!).toBeLessThan(700);
    expect(followStep(500, 500 + RUN_FROM + 50, "idle", otter).state).toBe("run");
    expect(followStep(500, 100, "idle", otter).goal!).toBeGreaterThan(100);
    // Once running it keeps running a bit longer (no flicker between the two).
    expect(followStep(500, 500 + RUN_FROM * 0.8, "run", otter).state).toBe("run");
    expect(followStep(500, 500 + RUN_FROM * 0.8, "walk", otter).state).toBe("walk");
  });

  it("wanders either way, now and then back home, never off its screen", () => {
    const range = { min: -400, max: 1500 };
    expect(wanderTarget(800, 0, range, rolls(0.1, 0.5))).toBe(0);
    expect(wanderTarget(800, 0, range, rolls(0.9, 0.9, 0))).toBe(860);
    expect(wanderTarget(800, 0, range, rolls(0.9, 0.1, 0))).toBe(740);
    // At the edge it turns around.
    expect(wanderTarget(1480, 0, range, rolls(0.9, 0.9, 0))).toBe(1420);
    for (let i = 0; i < 100; i++) {
      const t = wanderTarget(1400, 0, range, Math.random);
      expect(t).toBeGreaterThanOrEqual(range.min);
      expect(t).toBeLessThanOrEqual(range.max);
    }
  });

  it("only notices the pointer near itself", () => {
    expect(inReach(500, 0, 128, 560, 60)).toBe(true);
    expect(inReach(500, 0, 128, 500 + 128 + 150, -150)).toBe(true);
    expect(inReach(500, 0, 128, 500 + 128 + 200, 60)).toBe(false);
    expect(inReach(500, 0, 128, 560, -400)).toBe(false);
  });

  it("looks toward the pointer from its head", () => {
    expect(lookColumn(200, 0, 1)).toBe(0); // ahead
    expect(lookColumn(-200, 0, 1)).toBe(6); // behind
    expect(lookColumn(-200, 0, -1)).toBe(0); // facing left, so that's ahead
    expect(lookColumn(0, -200, 1)).toBe(2); // up
    expect(lookColumn(150, -150, 1)).toBe(1); // up and ahead
    expect(lookColumn(-150, -150, 1)).toBe(7); // up and behind
    expect(lookColumn(0, 200, 1)).toBe(5); // down at its feet
    expect(lookColumn(150, 120, 1)).toBe(4); // down and ahead
    expect(lookColumn(5, 5, 1)).toBe(3); // right on it: looks at you
  });

  it("counts quick back-and-forth as a rub", () => {
    let turns: number[] = [];
    let rubbed = false;
    for (const t of [0, 200, 400, 600]) ({ turns, rubbed } = trackRub(turns, t));
    expect(rubbed).toBe(true);
    expect(trackRub([0, 100], 5000)).toEqual({ turns: [5000], rubbed: false });
  });

  it("approaches without overshooting", () => {
    expect(approach(0, 20, 9)).toBe(9);
    expect(approach(15, 20, 9)).toBe(20);
    expect(approach(20, 0, 9)).toBe(11);
  });
});
