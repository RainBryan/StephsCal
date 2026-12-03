// Records the demo video (src/preview/demo.tsx) to an MP4, frame by frame.
//   1. npm run dev                       (serves http://localhost:1420)
//   2. node scripts/record-demo.mjs      -> video/stephscal-demo.mp4 (no sound)
// Options: --stills 2,8.5,20   save just those moments as PNGs (to check scenes)
//          --out <file.mp4>   --fps 30
//          --resume           keep frames from an interrupted run and carry on
// Headless Edge sometimes stops answering mid-run; a frame that takes too long
// restarts it and carries on from that frame.
// Needs Microsoft Edge (built into Windows 11) and ffmpeg (winget install Gyan.FFmpeg).
// Uses only the sample data in src/preview; nothing personal is recorded.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const FPS = Number(arg("fps", "30"));
const OUT = resolve(root, arg("out", "video/stephscal-demo.mp4"));
const STILLS = arg("stills", "")
  .split(",")
  .filter(Boolean)
  .map(Number);
const RESUME = process.argv.includes("--resume");
const URL = "http://localhost:1420/shots.html?shot=demo&record=1";

const edge = [`${process.env["ProgramFiles(x86)"]}\\Microsoft\\Edge\\Application\\msedge.exe`, `${process.env.ProgramFiles}\\Microsoft\\Edge\\Application\\msedge.exe`].find(existsSync);
if (!edge) throw new Error("Microsoft Edge wasn't found.");

function findFfmpeg() {
  if (spawnSync("ffmpeg", ["-version"]).status === 0) return "ffmpeg";
  const base = join(process.env.LOCALAPPDATA ?? "", "Microsoft", "WinGet", "Packages");
  if (!existsSync(base)) return null;
  for (const pkg of readdirSync(base).filter((d) => d.startsWith("Gyan.FFmpeg"))) {
    for (const build of readdirSync(join(base, pkg))) {
      const exe = join(base, pkg, build, "bin", "ffmpeg.exe");
      if (existsSync(exe)) return exe;
    }
  }
  return null;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const within = (promise, ms, what) => Promise.race([promise, sleep(ms).then(() => Promise.reject(new Error(`${what} took over ${ms / 1000} s`)))]);

/** A headless Edge showing the demo page, with a throwaway profile (never the user's own). */
async function openBrowser(launch) {
  const port = 9341 + (launch % 20);
  const profile = join(tmpdir(), `stephscal-demo-profile-${launch}`);
  const proc = spawn(edge, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check", `--user-data-dir=${profile}`, `--remote-debugging-port=${port}`, "--window-size=1920,1080", "--force-device-scale-factor=1", "about:blank"], { stdio: "ignore" });
  let url;
  for (let i = 0; i < 75 && !url; i++) {
    try {
      url = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === "page")?.webSocketDebuggerUrl;
    } catch {
      /* not up yet */
    }
    if (!url) await sleep(200);
  }
  if (!url) throw new Error("Edge didn't start.");
  const ws = new WebSocket(url);
  await new Promise((r) => ws.addEventListener("open", r, { once: true }));
  let nextId = 1;
  const pending = new Map();
  ws.addEventListener("message", (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) {
      const { ok, fail } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) fail(new Error(msg.error.message));
      else ok(msg.result);
    }
  });
  const send = (method, params = {}) =>
    new Promise((ok, fail) => {
      const id = nextId++;
      pending.set(id, { ok, fail });
      ws.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (expression) => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result.value;
  const close = async () => {
    await within(send("Browser.close"), 3000, "closing").catch(() => {});
    ws.close();
    proc.kill();
    await sleep(800);
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 });
    } catch {
      /* Edge may still hold a file for a moment; it's only a temp folder */
    }
  };

  await send("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url: URL });
  for (let i = 0; !(await evaluate("window.__demoReady === true")); i++) {
    if (i > 150) throw new Error("The demo page didn't load. Is `npm run dev` running?");
    await sleep(200);
  }
  await evaluate("document.fonts.ready.then(() => true)");
  const length = await evaluate("window.__demoLength");
  // Warm up: show every scene once so pictures and glass are ready.
  for (let s = 0; s < length; s += 2) await evaluate(`window.__demoFrame(${Math.round(s * FPS)})`);
  await sleep(1500);

  const capture = async (frame, format) => {
    await within(evaluate(`window.__demoFrame(${frame})`), 10000, `drawing frame ${frame}`);
    return (await within(send("Page.captureScreenshot", { format, quality: format === "jpeg" ? 93 : undefined, captureBeyondViewport: false }), 15000, `capturing frame ${frame}`)).data;
  };
  // A frame is kept only once two captures in a row match: a picture still
  // loading, or a layer not drawn yet, shows up as a difference.
  const shot = async (frame, file, format = "jpeg") => {
    let data = await capture(frame, format);
    for (let tries = 0; tries < 6; tries++) {
      const again = await capture(frame, format);
      if (again === data) break;
      data = again;
      if (tries === 5) console.log(`frame ${frame} kept changing; using the last capture`);
    }
    writeFileSync(file, Buffer.from(data, "base64"));
  };
  return { length, shot, close };
}

let launches = 0;
let browser = await openBrowser(launches++);
/** Takes one frame, restarting Edge (up to 3 times) if it stops answering. */
async function take(frame, file, format) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await browser.shot(frame, file, format);
    } catch (e) {
      if (attempt > 3) throw e;
      console.log(`${e.message}; restarting Edge`);
      await browser.close();
      browser = await openBrowser(launches++);
    }
  }
}

try {
  if (STILLS.length) {
    const dir = join(root, "video", "stills");
    mkdirSync(dir, { recursive: true });
    for (const s of STILLS) {
      const file = join(dir, `t${String(s).replace(".", "_")}.png`);
      await take(Math.round(s * FPS), file, "png");
      console.log("still", file);
    }
  } else {
    const ffmpeg = findFfmpeg();
    if (!ffmpeg) throw new Error("ffmpeg wasn't found. Install it with: winget install Gyan.FFmpeg");
    const frames = join(tmpdir(), "stephscal-demo-frames");
    if (!RESUME) rmSync(frames, { recursive: true, force: true });
    mkdirSync(frames, { recursive: true });
    const total = Math.round(browser.length * FPS);
    const started = Date.now();
    let made = 0;
    for (let f = 0; f < total; f++) {
      const file = join(frames, `${String(f).padStart(5, "0")}.jpg`);
      if (RESUME && existsSync(file)) continue;
      await take(f, file, "jpeg");
      made++;
      if (f % 60 === 0 && made > 30) {
        const s = (Date.now() - started) / 1000;
        console.log(`frame ${f}/${total}, ${Math.round(s)} s so far, about ${Math.round((((total - f) * s) / made / 60) * 10) / 10} min left`);
      }
    }
    mkdirSync(dirname(OUT), { recursive: true });
    // H.264 High, video-range yuv420p, 30 fps, fast start: what X (and most sites) want.
    const enc = spawnSync(ffmpeg, ["-y", "-hide_banner", "-loglevel", "error", "-framerate", String(FPS), "-i", join(frames, "%05d.jpg"), "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", "17", "-vf", "scale=in_range=full:out_range=tv,format=yuv420p", "-color_range", "tv", "-movflags", "+faststart", OUT], { stdio: "inherit" });
    if (enc.status !== 0) throw new Error("ffmpeg failed.");
    rmSync(frames, { recursive: true, force: true });
    console.log("video", OUT);
  }
} finally {
  await browser.close();
}
