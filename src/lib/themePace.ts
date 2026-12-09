/**
 * Theme animations at a gentle frame rate. A CSS animation is redrawn at the
 * monitor's refresh rate (164 times a second on a fast gaming monitor), which
 * slow petals and clouds don't need. At the Normal animation level the app
 * takes the themes' animations over and moves them on a timer instead,
 * THEME_FPS times a second: measured on a 164 Hz monitor that cut their GPU
 * use about 5x and their CPU use about 3x. Smooth leaves them to the browser
 * (full refresh rate); Light stops them in CSS (themeCss.ts).
 */
export const THEME_FPS = 30;

/** A theme's own animation: its keyframes were renamed `t-<id>-<name>` (themeCss.ts). */
export const isThemeAnimationName = (name: string) => /^t-[a-z0-9]{1,24}-/.test(name);

const themeAnimations = () =>
  document.getAnimations().filter((a): a is CSSAnimation => "animationName" in a && isThemeAnimationName((a as CSSAnimation).animationName));

/**
 * Moves the themes' animations `fps` times a second until the returned
 * function is called. Each one carries on from where it is.
 */
export function paceThemeAnimations(fps = THEME_FPS): () => void {
  const origin = new WeakMap<Animation, number>();
  const tick = () => {
    const now = performance.now();
    for (const a of themeAnimations()) {
      let o = origin.get(a);
      if (o === undefined) {
        o = now - Number(a.currentTime ?? 0);
        origin.set(a, o);
        a.pause();
      }
      a.currentTime = now - o;
    }
  };
  tick();
  const id = window.setInterval(tick, 1000 / fps);
  return () => {
    window.clearInterval(id);
    // Once paused from script, a CSS animation no longer follows
    // animation-play-state, so hand fresh ones back to CSS: Light cancels
    // them, and the caller's next data-animation starts them again.
    document.documentElement.dataset.animation = "light";
    void document.getAnimations(); // applies it now
  };
}
