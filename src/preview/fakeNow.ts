/**
 * README screenshots happen at one moment: 12:05 AM on October 19, 2026.
 * Import this first in shots.tsx so every clock, calendar and sample event
 * starts from it (time still moves on from there). `?now=real` keeps the real time;
 * `&record=1` (the demo video) stops the clock so a slow recording stays at 12:05.
 */
const RealDate = Date;

if (new URLSearchParams(location.search).get("now") !== "real") {
  const started = RealDate.now();
  const fixed = new RealDate(2026, 9, 19, 0, 5).getTime();
  const frozen = new URLSearchParams(location.search).has("record");
  const now = () => (frozen ? fixed : fixed + (RealDate.now() - started));

  class ShotDate extends RealDate {
    constructor(...args: unknown[]) {
      if (args.length === 0) super(now());
      else super(...(args as [number]));
    }
    static now() {
      return now();
    }
  }
  globalThis.Date = ShotDate as DateConstructor;
}

export {};
