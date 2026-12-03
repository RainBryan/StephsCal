"""The demo video's soundtrack: original music and a few soft sound effects,
made here in code, so there is nothing to license.

    python scripts/demo-audio.py <out.wav>

Psychedelic soul-pop at ~106 BPM in A minor. Its bars line up with the
video (src/preview/demo.tsx): the drums come in at 3.6 s and the last chord
lands at 42.2 s; change both together. Then scripts/record-demo.mjs renders
the picture, and ffmpeg puts the two together. Needs numpy.
"""
import sys
import wave
from pathlib import Path

import numpy as np

SR = 48000
LENGTH = 50.0
N = int(SR * LENGTH)
rng = np.random.default_rng(19)


def midi(n: float) -> float:
    return 440.0 * 2 ** ((n - 69) / 12)


def at(sec: float) -> int:
    return int(round(sec * SR))


def add(buf: np.ndarray, sound: np.ndarray, start: float, gain: float = 1.0, pan: float = 0.0) -> None:
    """Adds a mono sound to a stereo buffer at `start` seconds, panned -1..1."""
    i = at(start)
    if i >= N:
        return
    if i < 0:  # starts before the video: keep only the part that's in it
        sound, i = sound[-i:], 0
    s = sound[: N - i] * gain
    buf[0, i : i + len(s)] += s * np.sqrt((1 - pan) / 2) * np.sqrt(2)
    buf[1, i : i + len(s)] += s * np.sqrt((1 + pan) / 2) * np.sqrt(2)


def env_ad(n: int, attack: float, decay: float) -> np.ndarray:
    t = np.arange(n) / SR
    a = np.clip(t / max(attack, 1e-4), 0, 1)
    return a * np.exp(-np.maximum(t - attack, 0) / decay)


def lowpass(x: np.ndarray, cutoff: np.ndarray | float) -> np.ndarray:
    """One-pole low-pass; `cutoff` in Hz, may change over time."""
    c = np.broadcast_to(np.asarray(cutoff, dtype=float), x.shape)
    k = 1 - np.exp(-2 * np.pi * c / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc += k[i] * (x[i] - acc)
        y[i] = acc
    return y


def smooth(x: np.ndarray, sec: float) -> np.ndarray:
    w = max(1, int(sec * SR))
    c = np.cumsum(np.concatenate([np.zeros(w), x]))
    return (c[w:] - c[:-w]) / w


def reverb(buf: np.ndarray, seconds: float = 2.8, decay: float = 0.75) -> np.ndarray:
    """A soft, wide room: each side convolved with its own decaying noise."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    out = np.zeros_like(buf)
    size = 1 << int(np.ceil(np.log2(buf.shape[1] + n)))
    for ch in range(2):
        ir = rng.standard_normal(n) * np.exp(-t / decay)
        ir = lowpass(ir, 5000.0) if n < 200000 else ir
        ir /= np.sqrt(np.sum(ir**2))
        y = np.fft.irfft(np.fft.rfft(buf[ch], size) * np.fft.rfft(ir, size), size)
        out[ch] = y[: buf.shape[1]]
    return out


# ------------------------------------------------------------------ sfx ----
def pop(f: float) -> np.ndarray:
    """A soft, round 'bloop': a quick upward glide into a short tone."""
    n = at(0.22)
    t = np.arange(n) / SR
    freq = f * (0.7 + 0.3 * np.clip(t / 0.035, 0, 1))
    phase = 2 * np.pi * np.cumsum(freq) / SR
    return (np.sin(phase) + 0.15 * np.sin(2 * phase)) * env_ad(n, 0.004, 0.06)


def click(f: float = 1800) -> np.ndarray:
    n = at(0.05)
    t = np.arange(n) / SR
    return (np.sin(2 * np.pi * f * t) * 0.6 + lowpass(rng.standard_normal(n), 3000.0) * 0.5) * env_ad(n, 0.001, 0.012)


# ---------------------------------------------------------------- music ----
# Psychedelic soul-pop (original), built like a small synth studio: band-limited
# saw and square waves, a resonant analog-style filter, Juno-style chorus, a
# compressed kit (thud kick, snare with body, metallic hats, swung shaker), a
# melodic bass with chromatic approach notes, off-beat synth stabs, an
# arpeggio, and the whole mix pumping with the kick. ~106 BPM in A minor:
# Am9, Dm9, Fmaj7, E7sus4 to E7. 17 bars fit exactly between the widgets
# appearing (3.6 s) and the end card (42.2 s).
P_BAR = (42.2 - 3.6) / 17
P_BEAT = P_BAR / 4
P_ZERO = 3.6 - 2 * P_BAR
P_CHORDS = [  # (bass root, pad voicing, arp notes)
    (45, [60, 64, 67, 71], [69, 72, 76, 79]),  # Am9: C E G B over A
    (38, [57, 60, 64, 65], [65, 69, 72, 76]),  # Dm9: A C E F over D
    (41, [60, 64, 65, 69], [65, 69, 72, 76]),  # Fmaj7: C E F A over F
    (40, [59, 62, 64, 69], [64, 68, 71, 74]),  # E7sus4 (to E7 at the end of the bar)
]
SWING = 0.54  # 16ths pushed a little, like a real drummer
TABLE = 4096
_tables: dict = {}


def pbar(b: float) -> float:
    return P_ZERO + b * P_BAR


def swung(beat: float) -> float:
    """Pushes off-beat 16ths later by the swing amount."""
    q = round(beat * 4)
    return beat + ((SWING - 0.5) * 0.5 if q % 2 == 1 and abs(beat * 4 - q) < 1e-6 else 0)


def wavetable(kind: str, harmonics_: int) -> np.ndarray:
    key = (kind, harmonics_)
    if key not in _tables:
        ph = np.arange(TABLE) / TABLE
        y = np.zeros(TABLE)
        for k in range(1, harmonics_ + 1):
            a = {"saw": 1 / k, "square": (1 / k) if k % 2 else 0.0, "round": 1 / k**2.2}[kind]
            y += a * np.sin(2 * np.pi * k * ph)
        _tables[key] = y / np.max(np.abs(y))
    return _tables[key]


def osc(kind: str, f: float, n: int, cents: float = 0.0, phase: float = 0.0) -> np.ndarray:
    """A band-limited oscillator read from a coherent wavetable (no smeared phases)."""
    fr = f * 2 ** (cents / 1200)
    h = 1
    while h * 2 * fr < 15000 and h < 256:
        h *= 2
    tbl = wavetable(kind, h)
    idx = ((phase + fr * np.arange(n) / SR) % 1.0) * TABLE
    i0 = idx.astype(int)
    frac = idx - i0
    return tbl[i0] * (1 - frac) + tbl[(i0 + 1) % TABLE] * frac


def eq(x: np.ndarray, response) -> np.ndarray:
    """A static EQ in the frequency domain: response(freqs) -> gain."""
    n = x.shape[-1]
    f = np.fft.rfftfreq(n, 1 / SR)
    return np.fft.irfft(np.fft.rfft(x, axis=-1) * response(f), n=n, axis=-1)


def hp(fc: float, order: int = 2):
    return lambda f: 1 / np.sqrt(1 + (fc / np.maximum(f, 1e-3)) ** (2 * order))


def lp(fc: float, order: int = 2):
    return lambda f: 1 / np.sqrt(1 + (f / fc) ** (2 * order))


def bell(fc: float, db: float, width: float = 1.0):
    return lambda f: 10 ** (db / 20 * np.exp(-((np.log2(np.maximum(f, 1e-3) / fc)) ** 2) / (2 * (width / 2) ** 2)))


def svf(x: np.ndarray, cutoff, q: float = 0.9) -> np.ndarray:
    """A resonant low-pass (Chamberlin state-variable), cutoff in Hz, may sweep."""
    c = np.broadcast_to(np.asarray(cutoff, dtype=float), x.shape)
    fs = (2 * np.sin(np.pi * np.clip(c, 20, SR / 7) / SR)).tolist()
    xs = x.tolist()
    damp = 1 / q
    low = band = 0.0
    out = [0.0] * len(xs)
    for i, xi in enumerate(xs):
        f = fs[i]
        low += f * band
        band += f * (xi - low - damp * band)
        out[i] = low
    return np.asarray(out)


def compress(x: np.ndarray, thr_db: float, ratio: float, window: float = 0.012, release: float = 0.08) -> np.ndarray:
    level = np.sqrt(smooth(np.max(np.abs(x), axis=0) ** 2, window)) + 1e-9
    over = np.maximum(20 * np.log10(level) - thr_db, 0)
    gain = 10 ** (-over * (1 - 1 / ratio) / 20)
    return x * smooth(gain, release)


def chorus(x: np.ndarray, rate: float, base_ms: float = 8.0, depth_ms: float = 2.5, sign: float = 1.0) -> np.ndarray:
    idx = np.arange(len(x), dtype=float)
    d = (base_ms + depth_ms * np.sin(2 * np.pi * rate * idx / SR + (0 if sign > 0 else np.pi))) * SR / 1000
    return np.interp(idx - d, idx, x, left=0.0)


# --- drums ---
def kick2() -> np.ndarray:
    n = at(0.5)
    t = np.arange(n) / SR
    body = np.sin(2 * np.pi * np.cumsum(48 + 115 * np.exp(-t / 0.03)) / SR) * np.exp(-t / 0.24)
    knock = np.sin(2 * np.pi * 100 * t) * np.exp(-t / 0.05) * 0.35
    click_ = eq(rng.standard_normal(n), lambda f: hp(1500)(f) * lp(6000)(f)) * np.exp(-t / 0.003) * 0.4
    return np.tanh(2.0 * (body + knock + click_)) * 0.85


def snare2() -> np.ndarray:
    n = at(0.45)
    t = np.arange(n) / SR
    body = (0.65 * np.sin(2 * np.pi * 185 * t) + 0.3 * np.sin(2 * np.pi * 330 * t)) * np.exp(-t / 0.075)
    noise = eq(rng.standard_normal(n), lambda f: hp(900)(f) * lp(8500)(f)) * np.exp(-t / 0.15)
    return np.tanh(1.7 * (body + 0.9 * noise)) * 0.7


HAT_F = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0]


def hat2(open_: bool = False) -> np.ndarray:
    n = at(0.5 if open_ else 0.09)
    t = np.arange(n) / SR
    metal = sum(np.sign(np.sin(2 * np.pi * f * 1.6 * t + i)) for i, f in enumerate(HAT_F))
    return eq(metal, lambda f: hp(5500, 3)(f) * lp(10000, 3)(f)) * np.exp(-t / (0.2 if open_ else 0.028)) * 0.26


def shaker() -> np.ndarray:
    n = at(0.09)
    t = np.arange(n) / SR
    return eq(rng.standard_normal(n), lambda f: hp(3500, 3)(f) * lp(8000, 3)(f)) * np.clip(t / 0.008, 0, 1) * np.exp(-t / 0.035) * 0.34


def cymbal() -> np.ndarray:
    n = at(3.0)
    t = np.arange(n) / SR
    metal = sum(np.sign(np.sin(2 * np.pi * f * 2.3 * t + i)) for i, f in enumerate(HAT_F)) + rng.standard_normal(n) * 2
    return eq(metal, lambda f: hp(4500, 2)(f) * lp(14000)(f)) * np.exp(-t / 1.0) * 0.12


def psych() -> np.ndarray:
    drums = np.zeros((2, N))
    snare_bus = np.zeros((2, N))
    bass = np.zeros(N)
    pads = np.zeros((2, N))
    stabs = np.zeros((2, N))
    arp = np.zeros((2, N))
    rise = np.zeros((2, N))
    kicks: list[float] = []
    stab_times: list[float] = []
    K, S = kick2(), snare2()
    closed = [hat2() for _ in range(4)]
    opened = hat2(True)

    for b in range(0, 21):
        start = pbar(b)
        if start > LENGTH:
            break
        root, voicing, arp_notes = P_CHORDS[b % 4]
        nxt = P_CHORDS[(b + 1) % 4][0]
        intro, breakdown, final = b < 2, b in (17, 18), b == 19
        if b > 19:
            break

        # Pads: two detuned saws and a square per note, legato from bar to bar.
        n = at(P_BAR + (7.0 if final else 0.3))
        t = np.arange(n) / SR
        env = np.clip(t / (0.25 if intro else 0.04), 0, 1) * np.exp(-np.maximum(t - P_BAR, 0) / (2.5 if final else 0.12))
        chord = [m if not (b % 4 == 3 and False) else m for m in voicing]
        for note in chord:  # one detuned saw hard left, one hard right, a square under both
            f = midi(note)
            sq = osc("square", f, n, 0, 0.11) * 0.22
            add(pads, (osc("saw", f, n, -9) * 0.6 + sq) * env, start, 0.07 * (1.6 if intro else 1.0), -0.85)
            add(pads, (osc("saw", f, n, 9, 0.37) * 0.6 + sq) * env, start, 0.07 * (1.6 if intro else 1.0), 0.85)
        if b % 4 == 3 and not final:  # E7sus4 resolves to E7 for the last beat: A becomes G#
            m = at(P_BEAT + 0.3)
            tt = np.arange(m) / SR
            e7 = osc("saw", midi(68), m, -8) * 0.5 + osc("saw", midi(68), m, 8) * 0.5
            add(pads, e7 * np.clip(tt / 0.02, 0, 1) * np.exp(-np.maximum(tt - P_BEAT, 0) / 0.1), start + 3 * P_BEAT, 0.08)

        if 2 <= b <= 18:
            if not breakdown:
                for beat in ([0, 1.75, 2] if b % 2 == 0 else [0, 1.75, 2, 3.25]):
                    add(drums, K, start + swung(beat) * P_BEAT, 1.0)
                    kicks.append(start + swung(beat) * P_BEAT)
                for beat in (1, 3):
                    add(snare_bus, S, start + beat * P_BEAT, 0.9)
                if b % 2 == 1:
                    add(snare_bus, S, start + swung(3.75) * P_BEAT, 0.22)  # ghost note
            for e in range(8):
                if e == 7 and b % 2 == 1:
                    add(drums, opened, start + e * P_BEAT / 2, 0.8, 0.3)
                else:
                    add(drums, closed[e % 4], start + e * P_BEAT / 2, 1.2 if e % 2 else 0.8, 0.45)
            for s16 in range(16):
                add(drums, shaker(), start + swung(s16 / 4) * P_BEAT, 0.65 if s16 % 4 == 2 else 0.36, -0.5)

            # Bass: melodic and round, walking into the next chord with a chromatic step.
            line = [(0, 0, 0.6), (0.75, 0, 0.2), (1.0, 12, 0.45), (1.5, 7, 0.45), (2.0, 0, 0.5), (2.5, 10, 0.3), (2.75, 12, 0.2), (3.0, 7, 0.45), (3.5, (nxt - root) - 1, 0.45)]
            for beat, step, length in line:
                if breakdown and beat not in (0, 2):
                    continue
                f = midi(root + step)
                m = at(length * P_BEAT + 0.06)
                tb = np.arange(m) / SR
                tone = osc("round", f, m) + 0.18 * osc("saw", f, m, 0, 0.25)
                benv = np.clip(tb / 0.004, 0, 1) * (0.7 + 0.3 * np.exp(-tb / 0.12)) * np.clip((m / SR - tb) / 0.04, 0, 1)
                i = at(start + swung(beat) * P_BEAT)
                seg = np.tanh(1.6 * tone * benv) / 1.6
                bass[i : i + len(seg)] += seg[: max(0, N - i)]

            # Off-beat synth stabs (the bounce), not in the breakdown.
            if not breakdown and b >= 3:
                for beat in (0.5, 2.5, 3.25):
                    when = start + swung(beat) * P_BEAT
                    m = at(0.3)
                    ts = np.arange(m) / SR
                    for k, note in enumerate(voicing):
                        add(stabs, osc("saw", midi(note + 12), m, 6 if k % 2 else -6) * np.exp(-ts / 0.11), when + k * 0.003, 0.06, -0.3 + k * 0.2)
                    stab_times.append(when)

        # The arpeggio, from the theme scene to Settings, with ping-pong echoes.
        if 7 <= b <= 16:
            for s16 in range(16):
                note = arp_notes[[0, 1, 2, 3, 2, 1, 3, 2][s16 % 8]] + (12 if s16 in (6, 14) else 0)
                m = at(0.22)
                ta = np.arange(m) / SR
                tone = (osc("saw", midi(note), m) * 0.6 + osc("square", midi(note), m, 5) * 0.4) * np.clip(ta / 0.002, 0, 1) * np.exp(-ta / 0.07)
                when = start + swung(s16 / 4) * P_BEAT
                add(arp, tone, when, 0.08 * (1.0 if s16 % 4 == 0 else 0.75), 0.35 if s16 % 2 else -0.35)
                for r, (delay, pan) in enumerate(((0.75, -0.8), (1.5, 0.8))):
                    add(arp, tone, when + delay * P_BEAT, 0.08 * 0.35 ** (r + 1), pan)

        # Filtered-noise risers into the drums and into the last chord.
        if b in (1, 18):
            m = at(P_BAR)
            k = np.arange(m) / m
            noise = svf(rng.standard_normal(m), 400 + 7600 * k**2, 2.0)
            add(rise, noise * k**2 * 0.5, start, 1.0, -0.2)
            add(rise, svf(rng.standard_normal(m), 400 + 7600 * k**2, 2.0) * k**2 * 0.5, start, 1.0, 0.2)

        if final:
            add(drums, K, start, 1.0)
            add(drums, cymbal(), start, 1.0)
            kicks.append(start)
            m = at(4.5)
            tb = np.arange(m) / SR
            i = at(start)
            seg = osc("round", midi(33), m) * np.exp(-tb / 1.4) * np.clip(tb / 0.005, 0, 1)
            bass[i : i + len(seg)] += seg[: max(0, N - i)]

    tt = np.arange(N) / SR
    # Pad filter: opens through the intro, breathes in the groove, closes in the breakdown, then opens into the last chord and closes as it rings.
    cut = np.full(N, 2100.0)
    cut += 600 * np.sin(2 * np.pi * 0.07 * tt)
    intro_k = np.clip((tt - pbar(0)) / (3.6 - pbar(0)), 0, 1)
    cut = np.where(tt < 3.6, 600 + 1200 * intro_k**1.2, cut)
    bd = (tt >= pbar(17)) & (tt < 42.2)
    cut = np.where(bd, 1500 - 900 * np.clip((tt - pbar(17)) / P_BAR, 0, 1) + 2400 * np.clip((tt - pbar(18)) / P_BAR, 0, 1) ** 2, cut)
    cut = np.where(tt >= 42.2, 3000 * np.exp(-(tt - 42.2) / 2.5) + 400, cut)
    pads = np.stack([svf(pads[c], cut, 1.3) for c in range(2)])
    # Juno-style chorus: opposite modulation on each side for width.
    pads = np.stack([0.65 * pads[0] + 0.6 * chorus(pads[0], 0.5, 9.0, 3.0, sign=1), 0.65 * pads[1] + 0.6 * chorus(pads[1], 0.5, 9.0, 3.0, sign=-1)])

    # Stabs: a filter that snaps open on each hit.
    scut = np.full(N, 700.0)
    for st in stab_times:
        i = at(st)
        j = min(N, i + at(0.3))
        scut[i:j] += 3800 * np.exp(-(np.arange(j - i) / SR) / 0.07)
    stabs = np.stack([svf(stabs[c], scut, 1.6) for c in range(2)])

    # Arp: brightens over its section.
    acut = 900 + 3200 * np.clip((tt - pbar(7)) / (pbar(17) - pbar(7)), 0, 1)
    arp = np.stack([svf(arp[c], acut, 1.4) for c in range(2)])

    # Drums: glue them, give the snare a room, keep the low end tight.
    snare_wet = reverb(snare_bus, 1.1, 0.25)
    drums = compress(drums + snare_bus + 0.35 * snare_wet, -20, 4, release=0.06)
    drums = np.tanh(1.2 * drums) / 1.2
    drums = eq(drums, lambda f: hp(40)(f) * bell(100, 1.0, 1.2)(f) * bell(4500, 3.0, 2.0)(f))

    bass = eq(bass, lambda f: hp(40)(f) * lp(2800)(f) * bell(700, 2.5, 1.5)(f))
    bass2 = np.stack([bass, bass])

    # The whole mix (but the drums) pumps with the kick.
    pump = np.ones(N)
    dip = 1 - 0.45 * np.exp(-(np.arange(at(0.45)) / SR) / 0.13)
    for k in kicks:
        i = at(k)
        j = min(N, i + len(dip))
        pump[i:j] = np.minimum(pump[i:j], dip[: j - i])

    music_bus = (bass2 * 0.5 + pads * 0.95 + stabs * 0.85 + arp * 0.6) * pump
    wet = reverb(pads * 0.5 + stabs * 0.6 + arp * 0.7, 2.4, 0.6)
    mix = drums * 0.95 + music_bus + wet * 0.22 * pump + rise * 0.18
    mix = eq(mix, lambda f: hp(28)(f) * bell(9000, 1.5, 2.0)(f))
    mix = compress(mix, -16, 2.0, window=0.03, release=0.2)
    mix = np.tanh(1.05 * mix) / 1.05
    fade = np.clip(np.arange(N) / at(0.6), 0, 1) * np.clip((LENGTH - tt) / 2.0, 0, 1)
    return mix * fade


def few_sfx_a() -> np.ndarray:
    """A few soft touches, in the music's key: the widgets appearing, an event clicked and pinned, and a widget picked up and dropped."""
    s = np.zeros((2, N))
    notes = [69, 72, 74, 76, 79, 81, 84]
    bar = lambda b, beats=0: 3.6 + (b - 2) * P_BAR + beats * P_BEAT  # the video's grid (demo.tsx)
    for i in range(7):  # one widget per beat
        add(s, pop(midi(notes[i])), bar(2, i), 0.08, -0.4 + i * 0.13)
    add(s, click(1500), bar(4, 1), 0.16)  # an event clicked
    add(s, click(1300), bar(4, 3), 0.16)  # its card pinned
    add(s, click(1500), bar(15, 2), 0.18)  # the date picked up on beat 3
    add(s, click(1100), bar(16), 0.2)  # snapped into place on the downbeat
    return s + 0.25 * reverb(s, 1.4, 0.4)


def main() -> None:
    out = Path(sys.argv[1])
    mix = psych() * 0.8 + few_sfx_a() * 0.9
    mix /= np.max(np.abs(mix)) / 0.89
    pcm = (np.clip(mix, -1, 1) * 32767).astype(np.int16).T.copy()
    with wave.open(str(out), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print("audio", out, f"{LENGTH:.0f} s")


if __name__ == "__main__":
    main()
