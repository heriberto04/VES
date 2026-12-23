#!/usr/bin/env python3
"""VES sound design: professional SFX + generative music beds, all synthesized
in code. No samples, no licenses, no downloads, everything local.

Evolved from Heriberto's sound.py (14 effects + one Dm documentary bed):
layered synthesis (transient + body + tail), FM/additive/Karplus-Strong
voices, envelope filters, generated-impulse convolution reverb, ping-pong
delay, stereo width, seeded micro-variation, 12 music beds in different
keys/tempos auto-selected by style family + topic + format, storyboard cues
with tasteful density, sidechain ducking under narration, -14 LUFS mix.

CLI:
  python sound_design.py catalog                 # SFX + beds as JSON
  python sound_design.py select --style lemo:dataviz --topic "..." --format short-form
  python sound_design.py mix --project P --video final.mp4 --style ... --topic ...
"""
import argparse, hashlib, json, math, re, subprocess, sys, wave
from pathlib import Path
import numpy as np

SR = 48000
SCRIPTS = Path(__file__).resolve().parent

# --------------------------------------------------------------------- DSP kit
def _rng(seed):
    return np.random.default_rng(int(seed) & 0x7FFFFFFF)

def t_axis(dur):
    return np.arange(int(dur * SR)) / SR

def env_adsr(n, a=0.003, d=0.15, s=0.0, r=0.05, dur=None):
    t = np.arange(n) / SR
    dur = dur or n / SR
    attack = np.minimum(1.0, t / max(a, 1e-4))
    decay = s + (1 - s) * np.exp(-np.maximum(t - a, 0) / max(d, 1e-4))
    release = np.minimum(1.0, np.maximum(dur - t, 0) / max(r, 1e-4))
    return attack * decay * release

def fade_edges(x, ms=2.0):
    n = min(len(x), int(ms / 1000 * SR))
    if n > 1:
        x = x.copy(); ramp = np.linspace(0, 1, n)
        if x.ndim == 2: ramp = ramp[:, None]
        x[:n] *= ramp; x[-n:] *= ramp[::-1]
    return x

def _biquad(x, kind, freq, q=0.707):
    """RBJ biquad via scipy when present, FFT-shaped fallback otherwise."""
    try:
        from scipy.signal import lfilter
    except Exception:
        return _fft_filter(x, kind, freq)
    w = 2 * math.pi * min(freq, SR * 0.45) / SR
    alpha = math.sin(w) / (2 * q); cw = math.cos(w)
    if kind == 'lowpass': b = [(1 - cw) / 2, 1 - cw, (1 - cw) / 2]
    elif kind == 'highpass': b = [(1 + cw) / 2, -(1 + cw), (1 + cw) / 2]
    elif kind == 'bandpass': b = [alpha, 0, -alpha]
    else: raise ValueError(kind)
    a = [1 + alpha, -2 * cw, 1 - alpha]
    return lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=0)

def _fft_filter(x, kind, freq):
    n = len(x); f = np.fft.rfftfreq(n, 1 / SR)
    if kind == 'lowpass': g = 1 / (1 + (f / freq) ** 4)
    elif kind == 'highpass': g = 1 / (1 + (freq / np.maximum(f, 1)) ** 4)
    else: g = np.exp(-0.5 * (np.log2(np.maximum(f, 1) / freq) / 0.7) ** 2)
    if x.ndim == 2: g = g[:, None]
    return np.fft.irfft(np.fft.rfft(x, axis=0) * g, n, axis=0)

def sweep_filter(x, kind, f0, f1, q=1.1, chunks=24):
    """True time-varying biquad (whooshes): coefficients follow an
    exponential sweep, state stays continuous. The old overlapped-chunk
    approximation summed phase-shifted copies of the signal (comb
    filtering + amplitude ripple) and needed an arbitrary 1.6x makeup."""
    if x.ndim == 2:
        return np.column_stack([sweep_filter(x[:, c], kind, f0, f1, q)
                                for c in range(x.shape[1])])
    n = len(x); out = np.empty(n)
    s1 = s2 = 0.0  # transposed direct-form II state
    block = 64
    for start in range(0, n, block):
        frac = start / max(n - 1, 1)
        freq = min(f0 * (f1 / f0) ** frac, SR * 0.45)
        w = 2 * math.pi * freq / SR
        alpha = math.sin(w) / (2 * q); cw = math.cos(w)
        if kind == 'lowpass': b0, b1, b2 = (1 - cw) / 2, 1 - cw, (1 - cw) / 2
        elif kind == 'highpass': b0, b1, b2 = (1 + cw) / 2, -(1 + cw), (1 + cw) / 2
        elif kind == 'bandpass': b0, b1, b2 = alpha, 0.0, -alpha
        else: raise ValueError(kind)
        a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha
        b0, b1, b2, a1, a2 = b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0
        for i in range(start, min(n, start + block)):
            xi = float(x[i]); yi = b0 * xi + s1
            s1 = b1 * xi - a1 * yi + s2
            s2 = b2 * xi - a2 * yi
            out[i] = yi
    return out

def osc(freq, dur, kind='sine', glide=None, phase=0.0):
    t = t_axis(dur)
    if glide:
        f_t = freq * (glide / freq) ** (t / max(dur, 1e-6))
        ph = 2 * np.pi * np.cumsum(f_t) / SR + phase
    else:
        ph = 2 * np.pi * freq * t + phase
    if kind == 'sine': return np.sin(ph)
    if kind == 'triangle': return 2 / np.pi * np.arcsin(np.sin(ph))
    if kind == 'saw':
        # PolyBLEP saw: the naive ramp folds harmonics above Nyquist back
        # as inharmonic aliasing (-22 dB of total energy at 880 Hz, audible
        # harshness in riser/downlifter). BLEP correction at the wrap.
        p = ph / (2 * np.pi) % 1
        dt = np.clip((f_t if glide else freq) / SR, 1e-6, 0.5)
        y = 2 * p - 1
        m = p < dt
        if np.any(m):
            u = p[m] / dt[m] if glide else p[m] / dt
            y[m] -= u + u - u * u - 1
        m = p > 1 - dt
        if np.any(m):
            u = (p[m] - 1) / (dt[m] if glide else dt)
            y[m] -= u * u + u + u + 1
        # cutoff follows the glide top, else a rising saw stays muffled
        top = max(freq, glide or freq)
        return _biquad(y, 'lowpass', min(top * 8, 14000))
    if kind == 'square':
        return np.tanh(2.5 * np.sin(ph))
    raise ValueError(kind)

def additive(freq, dur, partials, glide=None, decay=0.3, attack=0.002):
    """Inharmonic partial stack. Each partial decays at decay*dscale
    (dscale was previously ignored, so glass/metal high partials rang as
    long as the fundamental: harsh, unphysical). Partials above 0.42*SR
    are dropped instead of folding back as aliasing (metal-clink had a
    26 kHz partial aliasing to 22 kHz); partials above 10 kHz taper off."""
    y = np.zeros(int(dur * SR))
    for ratio, amp, dscale in partials:
        f = freq * ratio
        if f > SR * 0.42:
            continue
        if f > 10000:
            amp *= 1.0 / (1.0 + ((f - 10000) / 6000) ** 2)
        part = osc(f, dur, glide=(glide * ratio if glide else None))
        y += amp * part * env_adsr(len(y), attack, decay * dscale, 0, 0.03, dur)
    return y

def fm(freq, dur, mod_ratio=2.0, index=3.0, decay=0.25, attack=0.002, glide=None):
    """FM voice. BUG FIXED: without glide, f_t used to collapse to a scalar,
    so cumsum produced a single phase value and the 'tone' was just a
    unipolar DC swell with no carrier at all (every non-glide FM SFX:
    chime, success, receive, cursor, pause... measured DC up to 0.31,
    spectral centroid ~0 Hz). High carrier x ratio x index combinations
    render 4x oversampled and decimate, so upper sidebands do not fold
    back as inharmonic aliasing (sparkle/shimmer/chime region)."""
    top = max(freq, glide or freq)
    os_factor = 4 if top * max(mod_ratio, 1.0) * max(index, 1.0) > SR * 0.35 else 1
    rate = SR * os_factor
    n = int(dur * SR)
    t = np.arange(n * os_factor) / rate
    f_t = freq * ((glide / freq) ** (t / dur) if glide else np.ones_like(t))
    idx = index * np.exp(-t / max(decay * 0.7, 1e-3))
    ph = 2 * np.pi * np.cumsum(f_t) / rate
    y = np.sin(ph + idx * np.sin(ph * mod_ratio))
    if os_factor > 1:
        try:
            from scipy.signal import resample_poly
            y = resample_poly(y, 1, os_factor)
        except Exception:  # FFT brickwall decimation fallback
            spec = np.fft.rfft(y)
            keep = len(spec) // os_factor
            y = np.fft.irfft(spec[:keep], n) / os_factor
        y = y[:n] if len(y) >= n else np.pad(y, (0, n - len(y)))
    return y * env_adsr(n, attack, decay, 0, 0.03, dur)

def karplus(freq, dur, brightness=0.5, seed=1, damp=0.996):
    """Karplus-Strong pluck. Fixes: the averaging feedback advances phase
    half a sample per period and int() truncated the period, so pitch ran
    +23..+52 cents sharp (beating against the FM note it doubles); the
    brightness feedback blend was dead code (`if False`); the noise burst
    carried a DC mean into the loop. Output is peak-normalized so pluck
    level is predictable next to FM voices, then resampled by the exact
    period ratio to land on pitch."""
    rng = _rng(seed); n = int(dur * SR)
    exact = SR / freq
    period = max(2, int(round(exact + 0.5)))
    buf = rng.normal(0, 1, period)
    buf = _biquad(buf, 'lowpass', 800 + brightness * 6000)
    buf = buf - np.mean(buf)
    # deterministic fundamental in the excitation: pure noise bursts leave
    # harmonic amplitudes to chance (some seeds nearly lose the fundamental)
    buf = buf / (np.max(np.abs(buf)) + 1e-12) * 0.65 \
        + 0.8 * np.sin(2 * np.pi * np.arange(period) / period)
    y = np.zeros(n)
    cur = buf.copy()
    pos = 0
    while pos < n:
        take = min(period, n - pos)
        y[pos:pos + take] = cur[:take]
        avg = 0.5 * (cur + np.roll(cur, -1))
        cur = damp * (brightness * cur + (1 - brightness) * avg)
        pos += take
    # effective period is period-(1-brightness)/2 (averaging advance)
    ratio = (period - (1 - brightness) / 2) / exact
    if abs(ratio - 1.0) > 1e-4:
        src = np.arange(n) * ratio
        y = np.interp(src, np.arange(n), y)
    peak = np.max(np.abs(y)) + 1e-12
    return (y / peak * 0.9) * env_adsr(n, 0.001, dur * 0.8, 0, 0.02, dur)

def noise(dur, rng, kind='white'):
    x = rng.normal(0, 1, int(dur * SR))
    if kind == 'pink':
        f = np.fft.rfftfreq(len(x), 1 / SR); f[0] = f[1]
        x = np.fft.irfft(np.fft.rfft(x) / np.sqrt(f / 1000), len(x))
        x /= (np.max(np.abs(x)) + 1e-9)
    return x

def stereo(x, pan=0.0, width=0.0, seed=1):
    """Mono -> stereo with equal-power pan; width adds decorrelated side."""
    if x.ndim == 2: return x
    ang = (pan + 1) * math.pi / 4
    L, R = x * math.cos(ang) * math.sqrt(2), x * math.sin(ang) * math.sqrt(2)
    if width > 0:
        d = int(0.00035 * SR * width) + 1
        side = np.concatenate([np.zeros(d), x[:-d]]) * 0.35 * width
        L, R = L + side, R - side
    return np.column_stack([L, R])

def place(dst, src, at):
    i = int(at * SR)
    if i >= len(dst): return
    if i < 0: src, i = src[-i:], 0
    j = min(len(dst), i + len(src))
    if j > i: dst[i:j] += src[:j - i]

_IR_CACHE = {}
def reverb(x, room='small', wet=0.25, seed=7):
    """Convolution reverb with a generated stereo impulse response."""
    spec = {'small': (0.45, 0.012), 'plate': (0.9, 0.004), 'hall': (1.9, 0.035)}[room]
    key = (room, seed)
    if key not in _IR_CACHE:
        rng = _rng(seed * 131 + len(room)); dur, pre = spec
        n = int(dur * SR); t = np.arange(n) / SR
        ir = np.column_stack([noise(dur, rng), noise(dur, rng)])
        ir *= np.exp(-t / (dur * 0.32))[:, None]
        ir = _biquad(ir, 'lowpass', 6500); ir = _biquad(ir, 'highpass', 180)
        ir[:int(pre * SR)] *= np.linspace(0, 1, int(pre * SR))[:, None]
        _IR_CACHE[key] = ir / (np.sqrt(np.sum(ir ** 2)) + 1e-9)
    ir = _IR_CACHE[key]
    if x.ndim == 1: x = stereo(x)
    nfft = 1 << int(math.ceil(math.log2(len(x) + len(ir))))
    wet_sig = np.fft.irfft(np.fft.rfft(x, nfft, axis=0) * np.fft.rfft(ir, nfft, axis=0), nfft, axis=0)
    # keep 80% of the IR tail (was 50%: hall tails were gated while still
    # ~-40 dB); finish() trims whatever falls below audibility
    out = np.zeros((len(x) + int(len(ir) * 0.8), 2))
    out[:len(x)] += x * (1 - wet * 0.5)
    out += wet_sig[:len(out)] * wet
    return out

def pingpong(x, delay=0.19, feedback=0.32, wet=0.18):
    if x.ndim == 1: x = stereo(x)
    d = int(delay * SR); out = np.zeros((len(x) + d * 4, 2)); out[:len(x)] += x
    tap = x.copy(); gain = wet
    for k in range(4):
        tap = tap[:, ::-1] * feedback if k else tap[:, ::-1]
        place(out, _biquad(tap, 'lowpass', 4200) * (gain if k == 0 else gain * feedback ** k), delay * (k + 1))
    return out

def normalize_peak(x, peak_db=-1.0):
    peak = np.max(np.abs(x)) + 1e-12
    return x * (10 ** (peak_db / 20) / peak)

def _fast_len(n):
    """Smallest 2/3/5-smooth length >= n. FFTs of arbitrary trimmed
    lengths (large prime factors) took seconds on this numpy."""
    best = 1 << int(math.ceil(math.log2(max(n, 1))))
    p2 = 1
    while p2 < best:
        p3 = p2
        while p3 < best:
            p5 = p3
            while p5 < best:
                if p5 >= n: best = p5
                if p5 > best // 5: break
                p5 *= 5
            if p3 > best // 3: break
            p3 *= 3
        p2 *= 2
    return best

def _quadrature(x, hp=120):
    """90-degree phase-shifted copy (FFT Hilbert), side high-passed with a
    zero-phase magnitude response in the same FFT (a biquad HP rotates
    phase and destroys the quadrature: wind balance skewed 1.9 dB).
    Pseudo-stereo side from quadrature has the same power as the source
    and is uncorrelated with it, so mono sums back exactly. The old
    delayed side comb-filtered each ear and skewed balance up to 3.3 dB
    on tonal SFX (glass-tap/metal-clink/bell), pitch vs delay."""
    n = _fast_len(len(x))
    spec = np.fft.rfft(x, n)
    f = np.fft.rfftfreq(n, 1 / SR)
    spec[1:-1] *= -1j
    spec *= 1.0 / np.sqrt(1.0 + (hp / np.maximum(f, 1.0)) ** 4)
    spec[0] = 0
    return np.fft.irfft(spec, n)[:len(x)]

def finish(x, pan=0.0, width=0.3, room=None, wet=0.22, seed=1):
    """SFX master chain: quadrature width (side high-passed at 120 Hz so
    sub/low body stays mono), DC block, consistent room (fixed IR seed:
    the room must not change between repetitions of the same cue; seed
    variation belongs in the source), trailing-silence trim, raised-cosine
    edge fades, true-peak normalization to -1 dBTP (sample-peak-only
    normalization let glass-tap reach -0.57 dBTP)."""
    if np.ndim(x) == 1:
        ang = (pan + 1) * math.pi / 4
        mid = x * math.cos(ang) * math.sqrt(2)
        side = x * math.sin(ang) * math.sqrt(2)
        if width > 0:
            quad = _quadrature(x) * (0.35 * width)
            y = np.column_stack([mid + quad, side - quad])
        else:
            y = np.column_stack([mid, side])
    else:
        y = x
    y = _biquad(y, 'highpass', 15)  # DC block; 34 Hz sub loses <0.1 dB
    if room: y = reverb(y, room, wet, seed=7)
    # trim trailing tail below -45 dB rel peak (+80 ms pad): several cues
    # carried 0.2-0.75 s of digital silence (boom-sub, shutter...), and
    # hall tails ring past the cue budget; at mix level (-19..-29 dB) a
    # -45 dB tail sits under -64 dBFS, inaudible under narration/bed
    peak = np.max(np.abs(y)) + 1e-12
    env = np.max(np.abs(y), axis=1)
    above = np.where(env > peak * 10 ** (-45 / 20))[0]
    trimmed = False
    if len(above):
        end = min(len(y), above[-1] + int(0.08 * SR))
        trimmed = end < len(y)
        y = y[:max(end, int(0.08 * SR))]
    # image stabilization: reverb wet interferes with dry per channel at
    # tonal frequencies, wandering the image up to 2.8 dB (ding/receive);
    # restore the intended pan-law RMS ratio, total power preserved
    rms_l = np.sqrt(np.mean(y[:, 0] ** 2)) + 1e-12
    rms_r = np.sqrt(np.mean(y[:, 1] ** 2)) + 1e-12
    ang = (pan + 1) * math.pi / 4
    ratio = (math.cos(ang) / max(math.sin(ang), 1e-6)) / (rms_l / rms_r)
    gain_l = min(1.43, max(0.7, math.sqrt(ratio)))
    y[:, 0] *= gain_l; y[:, 1] /= gain_l
    # raised-cosine fades: 3 ms in (keep transients, no edge click); out
    # 30 ms when trim cut into a still-audible tail, else 8 ms
    n_in = min(len(y), int(0.003 * SR))
    n_out = min(len(y), int((0.03 if trimmed else 0.008) * SR))
    if n_in > 1:
        y[:n_in] *= (0.5 - 0.5 * np.cos(np.linspace(0, math.pi, n_in)))[:, None]
    if n_out > 1:
        y[-n_out:] *= (0.5 + 0.5 * np.cos(np.linspace(0, math.pi, n_out)))[:, None]
    # true peak via 4x FFT oversampling (fast length: arbitrary trimmed
    # lengths made pocketfft take seconds)
    n_fast = _fast_len(len(y))
    up = np.fft.irfft(np.fft.rfft(y, n_fast, axis=0), n_fast * 4, axis=0) * 4
    true_peak = np.max(np.abs(up)) + 1e-12
    return y * (10 ** (-1.0 / 20) / true_peak)

def hz(midi): return 440.0 * 2 ** ((midi - 69) / 12)

# --------------------------------------------------------------------- SFX
# Each returns stereo float, peak-normalized; LEVEL is its mix level in dBFS
# (peak) under narration. seed gives subtle per-repetition variation.
def _var(seed, amt=0.04):
    return 1.0 + (_rng(seed).random() - 0.5) * 2 * amt

def sfx_soft_pop(seed=1):
    f = 620 * _var(seed, .06)
    body = fm(f, .22, 1.0, 2.2, .07, .001, glide=f * 1.9)
    click = _biquad(noise(.05, _rng(seed)), 'bandpass', 2400, 1.2) * env_adsr(int(.05*SR), .0005, .012)
    y = np.zeros(int(.22*SR)); place(y, body, 0); place(y, click * .5, 0)
    return finish(y, width=.25, seed=seed)
def sfx_bubble(seed=1):
    f = 480 * _var(seed, .08)
    y = fm(f, .34, 1.0, 1.6, .16, .004, glide=f * 2.6) * (0.7 + 0.3 * np.sin(2*np.pi*28*t_axis(.34)))
    return finish(y, width=.4, room='small', wet=.12, seed=seed)
def sfx_glass_tap(seed=1):
    f = 2637 * _var(seed, .02)
    y = additive(f, .7, [(1,.6,1),(2.76,.3,.6),(5.4,.14,.35),(8.9,.05,.2)], decay=.28)
    place(y, _biquad(noise(.03, _rng(seed)), 'highpass', 6000) * env_adsr(int(.03*SR), .0003, .006) * .35, 0)
    return finish(y[:int(.7*SR)], width=.35, room='plate', wet=.2, seed=seed)
def sfx_chime(seed=1):
    y = np.zeros(int(1.4*SR)); v = _var(seed, .006)
    for i, m in enumerate([88, 93]):
        place(y, fm(hz(m) * v, 1.1, 3.01, 1.8, .5, .002), i * .09)
    return finish(y, width=.5, room='plate', wet=.3, seed=seed)
def sfx_success(seed=1):
    y = np.zeros(int(1.2*SR))
    v = _var(seed, .006)
    for i, m in enumerate([76, 80, 83, 88]):
        place(y, fm(hz(m) * v, .8, 2.0, 2.4, .35, .002) * .8, i * .085)
    place(y, _biquad(noise(.4, _rng(seed)), 'highpass', 7000) * env_adsr(int(.4*SR), .05, .2) * .12, .2)
    return finish(y, width=.55, room='plate', wet=.28, seed=seed)
def sfx_error_soft(seed=1):
    y = np.zeros(int(.55*SR)); v = _var(seed, .008); place(y, fm(392*v, .45, 1.0, 1.4, .18, .004, glide=330*v), 0); place(y, .6 * fm(330*v, .5, 1.0, 1.2, .2, .004, glide=294*v), .05)
    return finish(_biquad(y, 'lowpass', 2600), width=.2, seed=seed)
def sfx_toggle(seed=1):
    y = np.zeros(int(.18*SR))
    place(y, fm(880*_var(seed,.01), .14, 1.0, 2.0, .05, .001, glide=1320*_var(seed,.01)), 0)
    place(y, _biquad(noise(.04, _rng(seed)), 'bandpass', 3200, 1.0) * env_adsr(int(.04*SR), .0005, .01), .01)
    return finish(y, width=.3, seed=seed)
def sfx_send(seed=1):
    x = noise(.55, _rng(seed), 'pink')
    y = sweep_filter(x, 'bandpass', 500, 4200, 1.4) * env_adsr(len(x), .12, .22, 0, .08, .55)
    place_y = fm(1175*_var(seed,.008), .35, 2.0, 1.6, .16, .003, glide=1568*_var(seed,.008))
    out = np.zeros(int(.7*SR)); place(out, y, 0); place(out, place_y * .35, .3)
    return finish(out, pan=.15, width=.6, seed=seed)
def sfx_receive(seed=1):
    y = np.zeros(int(.8*SR))
    v = _var(seed, .006)
    place(y, fm(1568*v, .5, 3.0, 1.7, .25, .002), 0)
    place(y, fm(2093*v, .6, 3.0, 1.5, .3, .002) * .7, .11)
    return finish(y, pan=-.1, width=.5, room='small', wet=.18, seed=seed)
def sfx_like_sparkle(seed=1):
    y = np.zeros(int(1.1*SR)); rng = _rng(seed)
    for i, m in enumerate([88, 91, 95, 98, 103]):
        place(y, fm(hz(m) * _var(seed + i, .01), .7, 3.98, 1.6, .38, .002) * .55, i * .055 + rng.random() * .01)
    return finish(y, width=.7, room='plate', wet=.32, seed=seed)
def sfx_cursor_move(seed=1):
    f = 1568 * _var(seed, .03)
    return finish(fm(f, .09, 1.0, 1.8, .028, .001), width=.2, seed=seed)
def sfx_select_confirm(seed=1):
    y = np.zeros(int(.5*SR))
    v = _var(seed, .006)
    place(y, fm(1047*v, .3, 2.0, 2.2, .14, .001), 0)
    place(y, fm(1568*v, .4, 2.0, 2.0, .18, .001) * .85, .06)
    place(y, _biquad(noise(.05, _rng(seed)), 'bandpass', 2800, 1.0) * env_adsr(int(.05*SR), .0005, .012) * .5, 0)
    return finish(y, width=.45, room='small', wet=.15, seed=seed)
def sfx_back_cancel(seed=1):
    y = np.zeros(int(.45*SR))
    v = _var(seed, .008)
    place(y, fm(784*v, .3, 1.0, 1.8, .13, .002), 0)
    place(y, fm(587*v, .35, 1.0, 1.6, .15, .002) * .8, .07)
    return finish(_biquad(y, 'lowpass', 3400), width=.3, seed=seed)
def sfx_panel_open(seed=1):
    x = noise(.5, _rng(seed), 'pink')
    y = sweep_filter(x, 'bandpass', 350, 2400, 1.2) * env_adsr(len(x), .16, .2, 0, .06, .5)
    out = np.zeros(int(.65*SR)); place(out, y, 0)
    place(out, fm(880*_var(seed,.008), .3, 2.0, 1.8, .14, .002, glide=1175*_var(seed,.008)) * .4, .32)
    return finish(out, width=.65, seed=seed)
def sfx_panel_close(seed=1):
    x = noise(.45, _rng(seed), 'pink')
    y = sweep_filter(x, 'bandpass', 2400, 380, 1.2) * env_adsr(len(x), .05, .18, 0, .05, .45)
    out = np.zeros(int(.6*SR)); place(out, y, 0)
    place(out, fm(659*_var(seed,.008), .25, 1.0, 1.6, .1, .002, glide=523*_var(seed,.008)) * .45, .3)
    return finish(out, width=.65, seed=seed)
def sfx_coin(seed=1):
    y = np.zeros(int(.9*SR))
    v = _var(seed, .006)
    place(y, additive(1976*v, .7, [(1,.55,1),(2.99,.3,.5),(5.43,.12,.3)], decay=.3), 0)
    place(y, additive(2637*v, .8, [(1,.5,1),(2.99,.26,.5)], decay=.34) * .9, .07)
    return finish(y, width=.5, room='plate', wet=.22, seed=seed)
def sfx_level_up(seed=1):
    y = np.zeros(int(1.6*SR)); v = _var(seed, .005)
    for i, m in enumerate([72, 76, 79, 84, 88]):
        place(y, (fm(hz(m)*v, .9, 2.0, 2.6, .4, .002) + .4 * karplus(hz(m)*v, .9, .6, seed + i)) * .75, i * .1)
    place(y, _biquad(noise(.8, _rng(seed)), 'highpass', 8000) * env_adsr(int(.8*SR), .25, .4) * .1, .35)
    return finish(y, width=.6, room='hall', wet=.3, seed=seed)
def sfx_unlock(seed=1):
    y = np.zeros(int(1.0*SR))
    place(y, _biquad(noise(.08, _rng(seed)), 'bandpass', 1800, 2.0) * env_adsr(int(.08*SR), .001, .025), 0)
    v = _var(seed, .006)
    place(y, fm(659*v, .5, 2.0, 2.0, .22, .002), .09)
    place(y, fm(988*v, .7, 2.0, 1.9, .3, .002) * .9, .2)
    return finish(y, width=.5, room='small', wet=.2, seed=seed)
def sfx_hover_blip(seed=1):
    return finish(fm(2093 * _var(seed, .02), .12, 1.0, 1.5, .04, .001) * .8, width=.25, seed=seed)
def sfx_pause(seed=1):
    y = np.zeros(int(.65*SR)); v = _var(seed, .008)
    place(y, fm(523*v, .35, 1.0, 1.7, .16, .003), 0)
    place(y, fm(523*v, .4, 1.0, 1.7, .18, .003) * .8, .14)
    return finish(_biquad(y, 'lowpass', 3000), width=.3, seed=seed)
def sfx_whoosh(seed=1):
    x = noise(1.1, _rng(seed), 'pink')
    y = sweep_filter(x, 'bandpass', 300, 3600, 0.9) * env_adsr(len(x), .34, .4, 0, .18, 1.1)
    y += sweep_filter(noise(1.1, _rng(seed+9), 'pink'), 'bandpass', 1800, 500, 1.1) * env_adsr(len(x), .5, .35, 0, .15, 1.1) * .5
    return finish(y, width=.8, seed=seed)
def sfx_sweep_riser(seed=1):
    dur = 1.8; t = t_axis(dur)
    y = osc(220, dur, 'saw', glide=880) * .5 + osc(440, dur, 'triangle', glide=1760) * .35
    y = sweep_filter(y, 'lowpass', 500, 7000, .8) * env_adsr(len(y), .9, 1.2, .12, .12, dur)
    y += sweep_filter(noise(dur, _rng(seed), 'pink'), 'bandpass', 600, 6000, 1.3) * env_adsr(len(y), 1.0, 1.0, .2, .1, dur) * .5
    return finish(y, width=.7, seed=seed)
def sfx_downlifter(seed=1):
    dur = 1.4; v = _var(seed, .008)
    y = osc(880*v, dur, 'saw', glide=165*v) * .45 + osc(1760*v, dur, 'triangle', glide=330*v) * .3
    y = sweep_filter(y, 'lowpass', 6500, 420, .8) * env_adsr(len(y), .08, .7, .1, .2, dur)
    return finish(y, width=.7, seed=seed)
def sfx_boom_sub(seed=1):
    dur = 1.8; t = t_axis(dur)
    y = osc(68, dur, 'sine', glide=34) * env_adsr(len(t), .004, .55, 0, .25, dur)
    y += _biquad(noise(dur, _rng(seed)), 'lowpass', 220) * env_adsr(len(t), .002, .3, 0, .2, dur) * 1.4
    place(y, fm(110, .8, 1.0, 2.5, .3, .002, glide=55) * .5, 0)
    return finish(y, width=.15, room='hall', wet=.18, seed=seed)
def sfx_cinematic_hit(seed=1):
    dur = 1.6
    y = osc(55, dur, 'sine', glide=36) * env_adsr(int(dur*SR), .003, .5, 0, .2, dur)
    y += _biquad(noise(dur, _rng(seed)), 'bandpass', 900, .6) * env_adsr(int(dur*SR), .001, .16, 0, .1, dur) * 1.2
    place(y, additive(220, 1.2, [(1,.3,1),(1.5,.18,.7),(2.02,.12,.5)], decay=.45), 0)
    return finish(y, width=.5, room='hall', wet=.34, seed=seed)
def sfx_stamp(seed=1):
    dur = .6
    y = _biquad(noise(dur, _rng(seed)), 'lowpass', 420) * env_adsr(int(dur*SR), .001, .07, 0, .05, dur) * 2.2
    y += osc(92, dur, 'sine', glide=64) * env_adsr(int(dur*SR), .001, .1, 0, .05, dur)
    y += _biquad(noise(dur, _rng(seed+3)), 'bandpass', 2600, .8) * env_adsr(int(dur*SR), .0005, .018, 0, .02, dur) * .8
    return finish(y, width=.3, room='small', wet=.14, seed=seed)
def sfx_paper_flip(seed=1):
    x = noise(.55, _rng(seed))
    y = sweep_filter(x, 'bandpass', 900, 3800, .7) * env_adsr(len(x), .14, .2, 0, .07, .55)
    return finish(y, pan=.1, width=.6, seed=seed)
def sfx_page_turn(seed=1):
    y = np.zeros(int(.9*SR))
    for i, at in enumerate([0, .28]):
        x = noise(.5, _rng(seed+i))
        seg = sweep_filter(x, 'bandpass', 700 + i*500, 3200 - i*700, .8) * env_adsr(len(x), .16, .18, 0, .06, .5)
        place(y, seg * (1 - i*.25), at)
    return finish(y, width=.65, seed=seed)
def sfx_ticks(seed=1):
    y = np.zeros(int(1.4*SR)); rng = _rng(seed)
    for k in range(14):
        f = (1650 + 45 * k) * _var(seed + k, .015)
        place(y, fm(f, .05, 1.0, 1.6, .014, .0005) * (.75 + rng.random()*.25), k * .088)
    return finish(y, width=.35, seed=seed)
def sfx_ding_number(seed=1):
    y = np.zeros(int(1.3*SR))
    v = _var(seed, .006)
    place(y, fm(1568*v, 1.0, 3.01, 1.9, .42, .002), 0)
    place(y, fm(2093*v, 1.1, 3.01, 1.7, .46, .002) * .75, .07)
    return finish(y, width=.5, room='plate', wet=.26, seed=seed)
def sfx_pop_pin(seed=1):
    y = np.zeros(int(.5*SR))
    place(y, fm(740 * _var(seed, .04), .3, 1.0, 2.4, .11, .001, glide=1180), 0)
    place(y, _biquad(noise(.06, _rng(seed)), 'bandpass', 1900, 1.4) * env_adsr(int(.06*SR), .0005, .016) * .7, .015)
    return finish(y, width=.4, room='small', wet=.14, seed=seed)
def sfx_draw_line(seed=1):
    dur = 1.2; t = t_axis(dur)
    x = _biquad(_biquad(noise(dur, _rng(seed)), 'bandpass', 3400, .55), 'lowpass', 9500)
    strokes = .55 + .45 * np.abs(np.sin(2*np.pi*2.6*t + np.sin(2*np.pi*.6*t)*2))
    return finish(x * strokes * env_adsr(len(x), .08, .9, .55, .18, dur), width=.45, seed=seed)
def sfx_chart_rise(seed=1):
    dur = 1.7
    v = _var(seed, .006)
    y = fm(330*v, dur, 1.0, 1.8, 1.1, .25, glide=990*v) + .3 * fm(660*v, dur, 2.0, 1.6, 1.1, .25, glide=1980*v)
    y = y[:int(dur*SR)] * env_adsr(int(dur*SR), .3, 1.2, .3, .15, dur)
    return finish(y, width=.55, room='small', wet=.16, seed=seed)
def sfx_typewriter(seed=1):
    y = np.zeros(int(1.45*SR)); rng = _rng(seed)
    for k in range(9):
        at = k * .115 + rng.random() * .02
        seg = _biquad(noise(.07, _rng(seed+k)), 'bandpass', 2300 * _var(seed+k, .1), .9) * env_adsr(int(.07*SR), .0005, .02)
        place(y, seg, at)
    place(y, fm(2093*_var(seed,.006), .4, 3.0, 1.6, .18, .001) * .7, 1.02)  # carriage bell
    return finish(y, width=.4, room='small', wet=.12, seed=seed)
def sfx_shutter(seed=1):
    y = np.zeros(int(.45*SR))
    for at, f in [(0, 3400), (.09, 2100)]:
        place(y, _biquad(noise(.08, _rng(seed+int(at*100))), 'bandpass', f, 1.1) * env_adsr(int(.08*SR), .0004, .02), at)
    place(y, fm(880*_var(seed,.01), .2, 1.0, 2.0, .06, .001, glide=660*_var(seed,.01)) * .5, .02)
    return finish(y, width=.45, seed=seed)
def sfx_scan_beep(seed=1):
    y = np.zeros(int(.7*SR))
    v = _var(seed, .006)
    for i, at in enumerate([0, .16]):
        place(y, fm((1760 if i == 0 else 2349)*v, .28, 1.0, 1.4, .11, .002), at)
    return finish(y, width=.35, room='small', wet=.12, seed=seed)
def sfx_chalk(seed=1):
    dur = 1.1; t = t_axis(dur)
    x = _biquad(_biquad(noise(dur, _rng(seed)), 'bandpass', 4200, .5), 'lowpass', 9500)
    strokes = .5 + .5 * np.abs(np.sin(2*np.pi*3.1*t + np.sin(2*np.pi*.8*t)*1.6))
    return finish(x * strokes * env_adsr(len(x), .06, .8, .5, .15, dur), width=.4, seed=seed)
def sfx_pencil(seed=1):
    dur = 1.0; t = t_axis(dur)
    x = _biquad(_biquad(noise(dur, _rng(seed)), 'bandpass', 5200, .6), 'lowpass', 9500)
    strokes = .45 + .55 * np.abs(np.sin(2*np.pi*4.2*t))
    return finish(x * strokes * env_adsr(len(x), .05, .75, .45, .14, dur) * .8, width=.4, seed=seed)
def sfx_brush(seed=1):
    dur = 1.3
    x = sweep_filter(noise(dur, _rng(seed), 'pink'), 'bandpass', 500, 2600, .7)
    return finish(x * env_adsr(len(x), .3, .65, .25, .25, dur), width=.7, seed=seed)
def sfx_wood_block(seed=1):
    f = 840 * _var(seed, .03)
    y = additive(f, .45, [(1,.7,1),(3.9,.28,.4),(9.2,.08,.2)], decay=.09)
    place(y, _biquad(noise(.04, _rng(seed)), 'bandpass', 3000, 1.0) * env_adsr(int(.04*SR), .0004, .01) * .6, 0)
    return finish(y[:int(.45*SR)], width=.3, room='small', wet=.16, seed=seed)
def sfx_metal_clink(seed=1):
    f = 3170 * _var(seed, .02)
    y = additive(f, .8, [(1,.5,1),(2.74,.32,.55),(5.43,.16,.3),(8.21,.06,.18)], decay=.24)
    return finish(y, width=.45, room='plate', wet=.2, seed=seed)
def sfx_water_drop(seed=1):
    f = 980 * _var(seed, .05)
    y = fm(f, .55, 1.0, 2.8, .2, .002, glide=f * .42)
    place(y, _biquad(noise(.3, _rng(seed)), 'bandpass', 1800, .8) * env_adsr(int(.3*SR), .01, .12) * .18, 0)
    return finish(y, width=.5, room='small', wet=.24, seed=seed)
def sfx_wind(seed=1):
    dur = 2.2; t = t_axis(dur)
    x = sweep_filter(noise(dur, _rng(seed), 'pink'), 'bandpass', 280, 950, .55)
    swell = .45 + .55 * np.sin(np.pi * t / dur) ** 1.5
    return finish(x * swell * env_adsr(len(x), .5, 1.6, .4, .5, dur), width=.9, seed=seed)
def sfx_crayon_scratch(seed=1):
    dur = .9; t = t_axis(dur)
    x = _biquad(_biquad(noise(dur, _rng(seed)), 'bandpass', 2900, .45), 'lowpass', 9000)
    strokes = .5 + .5 * np.abs(np.sin(2*np.pi*2.2*t + .8))
    return finish(x * strokes * env_adsr(len(x), .07, .65, .5, .16, dur) * .85, width=.45, seed=seed)
def sfx_bell(seed=1):
    y = np.zeros(int(1.65*SR)); v = _var(seed, .005)
    for k in range(3):
        place(y, additive(880*v, 1.15, [(1,.55,1),(2.02,.3,.7),(2.74,.2,.5),(3.76,.1,.35)], decay=.48), k * .24)
    return finish(y, width=.55, room='hall', wet=.26, seed=seed)
def sfx_step(seed=1):
    dur = .38
    y = _biquad(noise(dur, _rng(seed)), 'lowpass', 520) * env_adsr(int(dur*SR), .002, .07, 0, .05, dur) * 2.0
    y += _biquad(noise(dur, _rng(seed+4)), 'bandpass', 2400, .8) * env_adsr(int(dur*SR), .001, .025, 0, .02, dur) * .5
    return finish(y, width=.25, seed=seed)
def sfx_shimmer(seed=1):
    y = np.zeros(int(1.5*SR))
    v = _var(seed, .005)
    for i, m in enumerate([88, 91, 95, 98, 101]):
        place(y, fm(hz(m)*v, 1.1, 3.98, 1.7, .42, .015) * .5, i * .07)
    return finish(y, width=.75, room='plate', wet=.34, seed=seed)

SFX = {
 'soft-pop': ('ui', sfx_soft_pop, -22), 'bubble': ('ui', sfx_bubble, -24),
 'glass-tap': ('ui', sfx_glass_tap, -24), 'chime': ('ui', sfx_chime, -23),
 'success': ('ui', sfx_success, -21), 'error-soft': ('ui', sfx_error_soft, -25),
 'toggle': ('ui', sfx_toggle, -26), 'send': ('ui', sfx_send, -25),
 'receive': ('ui', sfx_receive, -24), 'like-sparkle': ('ui', sfx_like_sparkle, -24),
 'cursor-move': ('game', sfx_cursor_move, -28), 'select-confirm': ('game', sfx_select_confirm, -23),
 'back-cancel': ('game', sfx_back_cancel, -25), 'panel-open': ('game', sfx_panel_open, -25),
 'panel-close': ('game', sfx_panel_close, -25), 'coin': ('game', sfx_coin, -22),
 'level-up': ('game', sfx_level_up, -20), 'unlock': ('game', sfx_unlock, -22),
 'hover-blip': ('game', sfx_hover_blip, -29), 'pause': ('game', sfx_pause, -26),
 'whoosh': ('transition', sfx_whoosh, -24), 'sweep-riser': ('transition', sfx_sweep_riser, -23),
 'downlifter': ('transition', sfx_downlifter, -24), 'boom-sub': ('transition', sfx_boom_sub, -19),
 'cinematic-hit': ('transition', sfx_cinematic_hit, -19), 'stamp': ('transition', sfx_stamp, -21),
 'paper-flip': ('transition', sfx_paper_flip, -26), 'page-turn': ('transition', sfx_page_turn, -26),
 'ticks': ('data', sfx_ticks, -27), 'ding-number': ('data', sfx_ding_number, -23),
 'pop-pin': ('data', sfx_pop_pin, -23), 'draw-line': ('data', sfx_draw_line, -28),
 'chart-rise': ('data', sfx_chart_rise, -25), 'typewriter': ('data', sfx_typewriter, -26),
 'shutter': ('data', sfx_shutter, -24), 'scan-beep': ('data', sfx_scan_beep, -25),
 'chalk': ('material', sfx_chalk, -28), 'pencil': ('material', sfx_pencil, -29),
 'brush': ('material', sfx_brush, -27), 'wood-block': ('material', sfx_wood_block, -24),
 'metal-clink': ('material', sfx_metal_clink, -25), 'water-drop': ('material', sfx_water_drop, -24),
 'wind': ('material', sfx_wind, -27), 'crayon-scratch': ('material', sfx_crayon_scratch, -28),
 'bell': ('material', sfx_bell, -23), 'step': ('material', sfx_step, -27),
 'shimmer': ('material', sfx_shimmer, -26),
}
def render_sfx(name, seed=1):
    return SFX[name][1](seed)

# --------------------------------------------------------------------- music beds
# Chords as midi triads (root position); renderer voices them per instrument.
BEDS = {
 'documentary': dict(label='Documentary — Dm 92', key='D minor', bpm=92,
   chords=[(50,53,57),(46,50,53),(43,46,50),(45,49,52)], pad='warm', bass='pulse',
   melody='pluck', drums='soft', swing=0.0),
 'corporate': dict(label='Corporate — C major 110', key='C major', bpm=110,
   chords=[(48,52,55),(53,57,60),(55,59,62),(50,53,57)], pad='bright', bass='round',
   melody='epiano', drums='pop', swing=0.0, ext=(11,11,10,10)),  # Cmaj7 Fmaj7 G7 Dm7
 'tech': dict(label='Tech electronic — A minor 124', key='A minor', bpm=124,
   chords=[(45,48,52),(41,45,48),(43,47,50),(40,44,47)], pad='synth', bass='synth',
   melody='arp', drums='electronic', swing=0.0),  # Am F G E (V, harmonic minor)
 'playful': dict(label='Playful — G major 100', key='G major', bpm=100,
   chords=[(55,59,62),(48,52,55),(50,54,57),(52,55,59)], pad='bright', bass='round',
   melody='uke', drums='soft', swing=0.06),
 'cinematic': dict(label='Cinematic epic — D minor 80', key='D minor', bpm=80,
   chords=[(50,53,57),(46,50,53),(53,57,60),(45,49,52)], pad='strings', bass='deep',
   melody='piano', drums='cinematic', swing=0.0),
 'lofi': dict(label='Lo-fi — F major 76', key='F major', bpm=76,
   chords=[(53,57,60),(50,53,57),(46,50,53),(48,52,55)], pad='warm', bass='round',
   melody='epiano', drums='lofi', swing=0.14, ext=(11,10,11,10)),  # Fmaj7 Dm7 Bbmaj7 C7
 'jazz': dict(label='Jazz swing — Bb major 120', key='Bb major', bpm=120,
   chords=[(46,50,53),(51,55,58),(48,51,55),(53,57,60)], pad='epiano-pad', bass='walk',
   melody='piano', drums='jazz', swing=0.22, ext=(11,11,10,10)),  # Bbmaj7 Ebmaj7 Cm7 F7
 'synthwave': dict(label='Retro synthwave — E minor 118', key='E minor', bpm=118,
   chords=[(52,55,59),(48,52,55),(50,54,57),(47,51,54)], pad='synth', bass='synth',
   melody='arp', drums='electronic', swing=0.0),  # Em C D B (V, harmonic minor)
 'nature': dict(label='Nature ambient — C lydian 70', key='C lydian', bpm=70,
   chords=[(48,52,55),(50,54,57),(52,55,59),(55,59,62)], pad='strings', bass='deep',
   melody='pluck', drums='none', swing=0.0),  # C D Em G: F# kept, no F natural
 'mystery': dict(label='Mystery tension — C# minor 90', key='C# minor', bpm=90,
   chords=[(49,52,56),(45,49,52),(47,51,54),(44,48,51)], pad='dark', bass='pulse',
   melody='piano', drums='soft', swing=0.0),  # C#m A B G# (VII major, D# not D)
 'sports': dict(label='Sports energy — E major 140', key='E major', bpm=140,
   chords=[(52,56,59),(49,52,56),(45,49,52),(47,51,54)], pad='bright', bass='synth',
   melody='arp', drums='pop', swing=0.0),  # E C#m A B (I vi IV V, no bVII D)
 'news': dict(label='News urgent — G minor 128', key='G minor', bpm=128,
   chords=[(55,58,62),(51,55,58),(53,57,60),(50,54,57)], pad='synth', bass='pulse',
   melody='arp', drums='electronic', swing=0.0),
}

def _pad_note(midi, dur, kind, seed):
    f = hz(midi)
    if kind in ('warm', 'dark'):
        y = osc(f, dur, 'saw') * .5 + osc(f * 1.003, dur, 'saw') * .35 + osc(f / 2, dur) * .3
        y = _biquad(y, 'lowpass', 900 if kind == 'dark' else 1400)
    elif kind == 'strings':
        y = osc(f, dur, 'saw') * .45 + osc(f * 1.004, dur, 'saw') * .4 + osc(f * .997, dur, 'saw') * .3
        vib = 1 + .06 * np.sin(2*np.pi*5.2*t_axis(dur))
        y = _biquad(y * vib, 'lowpass', 2600)
    elif kind == 'synth':
        y = osc(f, dur, 'saw') * .4 + osc(f * 2, dur, 'square') * .12
        y = _biquad(y, 'lowpass', 2200)
    elif kind == 'epiano-pad':
        y = fm(f, dur, 1.0, 1.6, dur * .7, .01)
    else:  # bright
        y = osc(f, dur, 'triangle') * .6 + osc(f * 2, dur) * .18
        y = _biquad(y, 'lowpass', 3200)
    return y * env_adsr(len(y), min(.6, dur*.25), dur*.8, .55, min(.7, dur*.3), dur)

def _bass_note(midi, dur, kind):
    f = hz(midi)
    if kind == 'deep':
        y = osc(f, dur) + .35 * osc(f * 2, dur)
        return _biquad(y, 'lowpass', 420) * env_adsr(len(y), .01, dur*.75, .35, .12, dur)
    if kind == 'synth':
        y = osc(f, dur, 'saw') * .7 + osc(f, dur) * .6
        return _biquad(y, 'lowpass', 900) * env_adsr(len(y), .004, dur*.55, .18, .05, dur)
    if kind == 'pulse':
        y = osc(f, dur) + .3 * osc(f * 2, dur)
        return _biquad(y, 'lowpass', 650) * env_adsr(len(y), .004, .16, 0, .05, dur)
    y = osc(f, dur) + .45 * osc(f * 2, dur) + .12 * osc(f * 3, dur)  # round / walk
    return _biquad(y, 'lowpass', 800) * env_adsr(len(y), .006, dur*.6, .22, .06, dur)

def _melody_note(midi, dur, kind, seed):
    f = hz(midi)
    # Karplus damp is per period: unscaled, a 1760 Hz note decays ~4x
    # faster per second than 440 Hz and reads as a tick. Scale so decay
    # time is roughly register-independent.
    damp = 0.996 ** (440.0 / f)
    if kind == 'pluck': return karplus(f, dur, .55, seed, damp=damp)
    if kind == 'uke': return karplus(f, dur, .85, seed, damp=damp) * 1.1
    if kind == 'epiano': return fm(f, dur, 1.0, 2.1, dur*.55, .003)
    if kind == 'piano': return fm(f, dur, 1.0, 2.8, dur*.6, .002) + .3 * karplus(f, dur, .4, seed, damp=damp)
    return fm(f, dur, 2.0, 2.4, dur*.4, .002)  # arp synth

def _drum(kind, which, seed):
    rng = _rng(seed)
    if which == 'kick':
        dur = .32; y = osc(120, dur, 'sine', glide=44) * env_adsr(int(dur*SR), .001, .11, 0, .05, dur)
        y += _biquad(noise(dur, rng), 'bandpass', 2400, .8) * env_adsr(int(dur*SR), .0005, .012, 0, .02, dur) * .35
        return y
    if which == 'snare':
        dur = .28
        y = _biquad(noise(dur, rng), 'bandpass', 1900, .55) * env_adsr(int(dur*SR), .001, .075, 0, .04, dur)
        y += osc(196, dur, 'triangle') * env_adsr(int(dur*SR), .001, .05, 0, .03, dur) * .5
        return y
    if which == 'clap':
        y = np.zeros(int(.35*SR))
        for i in range(3):
            place(y, _biquad(noise(.2, _rng(seed+i)), 'bandpass', 1300, .9) * env_adsr(int(.2*SR), .001, .05), i*.012)
        place(y, _biquad(noise(.3, rng), 'bandpass', 1300, .9) * env_adsr(int(.3*SR), .002, .13), .04)
        return y
    if which == 'hat':
        dur = .07 if kind != 'open' else .3
        return _biquad(noise(dur, rng), 'highpass', 7800) * env_adsr(int(dur*SR), .0005, .022 if kind != 'open' else .12, 0, .02, dur)
    if which == 'shaker':
        dur = .16
        return _biquad(noise(dur, rng), 'bandpass', 6200, .7) * env_adsr(int(dur*SR), .03, .06, 0, .04, dur)
    if which == 'tom':
        dur = .5; return osc(98, dur, 'sine', glide=62) * env_adsr(int(dur*SR), .002, .22, 0, .08, dur)
    return np.zeros(1)

def _voice_lead(midi, target, lo=53, hi=72):
    """Octave of `midi` closest to target, kept inside [lo, hi]: pad/bass
    voicings move by step instead of jumping octaves between chords."""
    cand = midi + 12 * round((target - midi) / 12)
    while cand < lo: cand += 12
    while cand > hi: cand -= 12
    return cand

def render_bed(bed_id, seconds, seed=1, tempo_scale=1.0):
    """Generative bed: 2-bar intro (no drums, sparse) -> 2-bar build ->
    main loops with a breakdown bar every 16 bars -> penultimate bar ->
    final bar resolves on the tonic, drums out, long bass root.
    Melody stays in MIDI <=84 at <=~5 notes/bar (arp) / ~3.2 (others) so
    it sits above the voice without fighting it; contour is stepwise.
    Pad/bass are voice-led; jazz/lofi/corporate pads add the diatonic 7th.
    Notes/drums are cached per render (few seeded variants rotate), so a
    424 s bed renders in seconds, not minutes. Deterministic for
    (bed, seconds, seed, tempo). Stereo float32."""
    cfg = BEDS[bed_id]; bpm = cfg['bpm'] * tempo_scale
    beat = 60.0 / bpm; bar = beat * 4
    total = max(seconds, bar * 2)
    out = np.zeros((int((total + 2.5) * SR), 2), dtype=np.float32)
    n_bars = int(math.ceil(total / bar))
    swing_delay = cfg['swing'] * beat * .5
    # per-render caches: identical pad/bass/melody notes and drum hits
    # recur every loop; regenerating them dominated render time.
    _cache = {}
    def cached(key, make):
        if key not in _cache: _cache[key] = make()
        return _cache[key]
    def pad_note(midi):
        return cached(('pad', midi),
                      lambda: _pad_note(midi, bar * 1.08, cfg['pad'], seed))
    def bass_note(midi, dur, kind):
        return cached(('bass', midi, round(dur, 3), kind),
                      lambda: _bass_note(midi, dur, kind))
    def mel_note(midi, variant):
        variant %= 3  # three seeded excitations rotate; unbounded = no cache
        return cached(('mel', midi, variant),
                      lambda: _melody_note(midi, beat * (1.15 if cfg['melody'] == 'arp' else 1.35),
                                           cfg['melody'], seed + variant * 101))
    def drum(which, variant):
        return cached(('drum', which, variant % 4),
                      lambda: _drum(cfg['drums'], which, seed + (variant % 4) * 131))
    prev_pad = None; prev_bass = None; prev_idx = None; hit = 0
    for b in range(n_bars):
        final = b == n_bars - 1 and n_bars > 4
        ch_idx = 0 if final else b % len(cfg['chords'])
        ch = cfg['chords'][ch_idx]
        t0 = b * bar
        loop_i = b // len(cfg['chords'])
        # section: intro / build / main / breakdown / outro / final
        if final: density, gain, drums_on = 0.30, 0.90, False
        elif b < 2: density, gain, drums_on = 0.45, 0.95, False
        elif b < 4: density, gain, drums_on = 0.75, 0.92, True
        elif b >= n_bars - 2: density, gain, drums_on = 0.55, 0.85, True
        elif b % 16 == 15: density, gain, drums_on = 0.50, 0.86, False
        else: density, gain, drums_on = 1.0, 1.0, True
        if cfg['drums'] == 'cinematic' and b == 0: drums_on = True
        if drums_on and 4 <= b < n_bars - 2:
            density *= (0.9, 1.0, 1.05, 0.85)[loop_i % 4]  # loop breathing
        # pad, voice-led (wide, quiet: leaves the voice its space)
        voiced = []
        for j, m in enumerate(ch):
            target = prev_pad[j] if prev_pad else (60, 64, 68)[j]
            v = _voice_lead(m, target)
            voiced.append(v)
            place(out, stereo(pad_note(v) * (.16 * gain),
                              pan=(-.45, 0, .45)[j % 3], width=.5), t0)
        prev_pad = voiced
        ext = cfg.get('ext')
        if ext:  # diatonic 7th in the pad (maj7/min7/dom7 per chord)
            v = _voice_lead(ch[0] + ext[ch_idx], 65)
            place(out, stereo(pad_note(v) * (.09 * gain), pan=.2, width=.5), t0)
        # bass, root voice-led into MIDI 31..43
        root = _voice_lead(ch[0], prev_bass if prev_bass else 36, lo=28, hi=43)
        prev_bass = root
        sparse_bass = density < 0.6
        if final:
            place(out, stereo(bass_note(root, bar * .95, cfg['bass']
                                        if cfg['bass'] != 'walk' else 'round')
                              * (.5 * gain), width=.1), t0)
        elif cfg['bass'] == 'walk':
            nxt = cfg['chords'][(b + 1) % len(cfg['chords'])][0]
            nxt_root = _voice_lead(nxt, root, lo=28, hi=43)
            approach = nxt_root - 1 if loop_i % 2 == 0 else nxt_root + 1
            walk = [root, root + 7, root + 9, approach]
            for k in range(4):
                at = t0 + k * beat + (swing_delay if k % 2 else 0)
                place(out, stereo(bass_note(walk[k], beat * .95, 'walk')
                                  * (.5 * gain), width=.1), at)
        elif cfg['bass'] == 'pulse':
            for k in range(4):
                if sparse_bass and k % 2: continue
                place(out, stereo(bass_note(root, beat * .8, 'pulse')
                                  * ((.55 if k % 2 == 0 else .38) * gain),
                                  width=.1), t0 + k * beat)
        elif cfg['bass'] == 'synth':
            for k in range(8):  # root on beats, octave on offbeats
                if final and k % 2: continue
                midi = root + 12 if k % 2 else root
                if k == 6 and loop_i % 2: midi = root + 7
                place(out, stereo(bass_note(midi, beat * .45, 'synth')
                                  * (.42 * gain), width=.15),
                      t0 + k * beat / 2)
        else:
            pattern = [0, 0, 7, 0] if loop_i % 2 == 0 else [0, 7, 0, 7]
            for k, off in enumerate(pattern):
                if sparse_bass and k % 2: continue
                place(out, stereo(bass_note(root + off, beat * .9, cfg['bass'])
                                  * (.48 * gain), width=.1), t0 + k * beat)
        # melody / arp: stepwise contour, capped register, accented
        pattern_rng = _rng(seed * 31 + b * 7 + loop_i * 101)
        prob = density * (0.62 if cfg['melody'] == 'arp' else 0.40)
        for k in range(8):
            if final and k not in (0, 4): continue
            if not final and pattern_rng.random() > prob: continue
            if final:
                idx = 0 if k == 0 else 1
            elif prev_idx is None:
                idx = int(pattern_rng.integers(0, 3))
            else:
                step = pattern_rng.choice([-1, 0, 0, 1, 1, 2, -2],
                                          p=[.24, .22, .10, .24, .10, .05, .05])
                idx = min(2, max(0, prev_idx + int(step)))
            prev_idx = idx
            midi = ch[idx] + 24
            while midi > 84: midi -= 12
            if not final and midi <= 72 and pattern_rng.random() < .12:
                midi += 12
            vel = .30 * gain * (1.15 if k == 0 else .88 if k % 2 else 1.0)
            vel *= 0.85 + 0.3 * pattern_rng.random()
            at = t0 + k * beat / 2 + (swing_delay if k % 2 else 0)
            place(out, stereo(mel_note(midi, b * 8 + k) * vel,
                              pan=(-.35 if k % 2 else .35), width=.35), at)
        # drums (swing applies to every eighth-note layer, not just melody)
        drums = cfg['drums']
        if b < 2 and drums in ('pop', 'electronic'):
            for k in (0, 2):
                hit += 1
                place(out, stereo(drum('kick', hit) * .4, width=.05), t0 + k * beat)
            for k in range(8):
                hit += 1
                place(out, stereo(drum('hat', hit) * (.12 if k % 2 else .08),
                                  pan=.2, width=.3), t0 + k * beat / 2)
        if drums != 'none' and drums_on:
            dgain = gain * (0.7 if b >= n_bars - 2 else 1.0)
            def hit_at(which, at, level, pan=0.0, width=.3):
                nonlocal hit; hit += 1
                place(out, stereo(drum(which, hit) * (level * dgain),
                                  pan=pan, width=width), at)
            if drums in ('pop', 'electronic'):
                for k in range(4): hit_at('kick', t0 + k * beat, .8, width=.05)
                for k in (1, 3):
                    hit_at('clap' if drums == 'pop' else 'snare',
                           t0 + k * beat, .5, width=.4)
                for k in range(8):
                    hit_at('hat', t0 + k * beat / 2 + (swing_delay if k % 2 else 0),
                           .22 if k % 2 else .13, pan=.2)
            elif drums == 'cinematic':
                hit_at('tom', t0, .9, width=.2)
                if b > 0: hit_at('tom', t0 + beat * 2.5, .6, width=.2)
                for k in range(4):
                    hit_at('shaker', t0 + k * beat + beat / 2, .16, pan=-.25, width=.4)
            elif drums == 'jazz':
                for k in range(8):
                    hit_at('hat', t0 + k * beat / 2 + (swing_delay if k % 2 else 0),
                           .2 if k % 2 == 0 else .3, pan=.3)
                for k in (1, 3): hit_at('hat', t0 + k * beat, .35, pan=-.3)
                for k in (0, 2): hit_at('kick', t0 + k * beat, .20, width=.05)
                if b % 2: hit_at('snare', t0 + 3 * beat, .16, width=.4)
            elif drums == 'lofi':
                for k in (0, 2.5): hit_at('kick', t0 + k * beat, .62, width=.05)
                for k in (1, 3): hit_at('snare', t0 + k * beat, .34, width=.35)
                for k in range(8):
                    hit_at('hat', t0 + k * beat / 2 + (swing_delay if k % 2 else 0),
                           .1, pan=.2)
            else:  # soft
                for k in (0, 2): hit_at('kick', t0 + k * beat, .5, width=.05)
                for k in range(8):
                    hit_at('shaker', t0 + k * beat / 2 + (swing_delay if k % 2 else 0),
                           .13, pan=-.2, width=.4)
            if b % 4 == 3 and loop_i % 2 == 1 and b < n_bars - 2:
                fill = 'tom' if drums in ('soft', 'cinematic') else \
                    'clap' if drums == 'pop' else 'snare'
                hit_at(fill, t0 + 3 * beat, .32, width=.4)
                hit_at(fill, t0 + 3.5 * beat, .24, width=.4)
    out = out[:int(total * SR)]
    # master glue, chunked/in-place: a 424 s stereo float64 chain of
    # tanh/highpass/RMS copies peaks near 1 GB and OOMs a busy machine.
    def rms_of(x):
        acc = 0.0
        for i in range(0, len(x), SR * 10):
            seg = x[i:i + SR * 10].astype(np.float64)
            acc += float(np.sum(seg * seg))
        return math.sqrt(acc / max(x.size, 1)) + 1e-9
    out *= 1.15; np.tanh(out, out=out)
    # DC block (decaying sine bass/kick notes otherwise leave up to
    # 0.046 mean offset), 28 Hz highpass in 5 s chunks with state
    try:
        from scipy.signal import lfilter, lfilter_zi
        w = 2 * math.pi * 28 / SR; alpha = math.sin(w) / (2 * 0.707)
        cw = math.cos(w)
        bb = np.array([(1 + cw) / 2, -(1 + cw), (1 + cw) / 2])
        aa = np.array([1 + alpha, -2 * cw, 1 - alpha])
        bb, aa = bb / aa[0], aa / aa[0]
        zi = np.repeat(lfilter_zi(bb, aa)[:, None], 2, axis=1) * out[0]
        for i in range(0, len(out), SR * 5):
            seg, zi = lfilter(bb, aa, out[i:i + SR * 5], axis=0, zi=zi)
            out[i:i + SR * 5] = seg
    except Exception:
        out = _biquad(out, 'highpass', 28).astype(np.float32)
    out *= np.float32((10 ** (-19 / 20)) / rms_of(out))
    # peak ceiling: pluck/kick transients otherwise crest 16+ dB over the
    # bed RMS and poke through the ducking; soft-cap, restore RMS once
    for ceiling in (0.52, 0.56):
        out /= ceiling; np.tanh(out, out=out); out *= ceiling
        out *= np.float32((10 ** (-19 / 20)) / rms_of(out))
    fade_in = int(min(1.2, total * .08) * SR)
    fade_out = int(min(1.8, bar * .9, total * .1) * SR)
    if fade_in > 1: out[:fade_in] *= np.linspace(0, 1, fade_in, dtype=np.float32)[:, None]
    if fade_out > 1: out[-fade_out:] *= np.linspace(1, 0, fade_out, dtype=np.float32)[:, None]
    return fade_edges(out, 2)

# --------------------------------------------------------------------- auto-selection
# Slug -> bed for every catalog style in main (99). Keyed by slug with a
# category fallback, so the 96-style catalog after the engine port (three
# image-generation styles removed) keeps working unchanged.
CATEGORY_BED = {
 'Edit & Documentary': 'documentary', 'Painting & Illustration': 'nature',
 'Sketch & Board': 'corporate', 'Traditional Crafts': 'nature',
 'Print & Printmaking': 'lofi', 'Graphic & Type': 'corporate',
 'Line Diagrams': 'tech', 'Cartoons': 'playful', 'Games': 'synthwave',
 'Film & Tape': 'mystery', 'Screens & Interfaces': 'tech',
 'Light & Lines': 'tech', '3D & Miniature': 'playful',
 'Instruments & Evidence': 'documentary', 'Data & Maps': 'corporate',
}
STYLE_BED = {
 'caption-news':'news','newsreel':'documentary','countdown':'news','city-symphony':'jazz',
 'visual-investigation':'mystery','kino-montage':'cinematic','telestrator':'sports','news-package':'news',
 'crayon-book':'playful','watercolor':'nature','impasto':'cinematic','urban-sketch':'lofi','colored-pencil':'playful',
 'one-line':'corporate','whiteboard':'corporate','chalkboard':'lofi','sketchnote':'corporate',
 'stick-explainer':'playful','ipad-sketch':'lofi','marker-paper':'corporate',
 'ink-wash':'nature','shadow-puppet':'mystery','ukiyoe':'nature','papercut-red':'playful',
 'paper-lantern':'nature','stained-glass':'cinematic','gilded-illumination':'cinematic',
 'risograph':'lofi','halftone-dossier':'mystery','woodcut':'documentary','engraving':'cinematic',
 'silkscreen-poster':'sports','printed-long-take':'lofi','pop-art':'sports','vintage-collage':'jazz',
 'swiss-motion':'corporate','spy-titles':'jazz','art-deco':'jazz','pictogram-motion':'corporate',
 'bauhaus-shapes':'corporate','flat-space-explainer':'corporate','text-flash-cuts':'sports','silhouette-rhythm':'jazz',
 'blueprint':'tech','iso-infographic':'tech','teardown':'tech','hardcore-info':'news',
 'precise-mechanism':'tech','instruction-manual':'corporate','pen-plotter':'tech','assembly-line-diagram':'tech',
 'rubber-hose':'jazz','cel-anime-80s':'synthwave','scifi-toon':'synthwave','midcentury-toon':'jazz',
 'comic-history':'playful','manga-panels':'synthwave',
 'pixel-rpg':'synthwave','hd-2d':'cinematic','microgame':'playful','game-show':'sports',
 'ascii-crt':'synthwave','silent-film':'jazz','backrooms':'mystery','scratch-film':'mystery','double-exposure':'lofi',
 'dark-keynote':'tech','living-screencast':'tech','hologram-hud':'tech','desktop-flythrough':'tech',
 'spreadsheet':'corporate','one-bit-dither':'synthwave',
 'circuit-board':'tech','firefly-pointillism':'nature','flow-field':'nature','oscilloscope-math':'tech','neon-tubes':'synthwave',
 'brick-toy':'playful','paper-popup':'playful','tilt-shift':'nature','lowpoly-island':'nature',
 'glass-product':'corporate','memphis-diorama':'sports','isometric-picture-book':'playful','crayon-world':'nature',
 'satellite-briefing':'documentary','briefing-board':'news','lidar-survey':'tech','microscope':'documentary',
 'archive-lighttable':'documentary','security-xray':'mystery','dark-documentary':'mystery','thermal-camera':'mystery',
 'dataviz':'corporate','white-model':'corporate','data-physical':'corporate','transit-map':'corporate',
 'map-explainer':'documentary','pip-simulation':'tech',
}
KEYWORD_BED = [
 (r'\b(mystery|secret|hidden|alien|ghost|haunted|conspiracy|unsolved|misterio|secreto)\b', 'mystery'),
 (r'\b(money|bank|rich|billion|stock|invest|salary|price|cost|dinero|banco)\b', 'corporate'),
 (r'\b(war|battle|empire|king|ancient|history|century|guerra|historia)\b', 'cinematic'),
 (r'\b(sport|race|fast|speed|record|champion|deporte|carrera)\b', 'sports'),
 (r'\b(space|rocket|computer|robot|ai|quantum|code|espacio|tecnolog)\b', 'tech'),
 (r'\b(ocean|forest|animal|planet|earth|nature|tide|moon|océano|naturaleza|marea)\b', 'nature'),
 (r'\b(kid|toy|game|fun|play|juego|juguete)\b', 'playful'),
 (r'\b(news|breaking|election|president|noticia)\b', 'news'),
]
def slug_of(style):
    s = str(style or '').strip().lower()
    return s[5:] if s.startswith('lemo:') else s

def select_bed(style='auto', topic='', fmt='long-form', mode='fast', override='auto'):
    """Deterministic bed choice with a human-readable reason. Manual wins."""
    if override and override != 'auto':
        if override == 'off':
            return {'bed': None, 'reason': 'music off (manual)', 'tempoScale': 1.0}
        if override not in BEDS:
            raise ValueError(f'Unknown music bed: {override}')
        return {'bed': override, 'reason': 'manual override', 'tempoScale': 1.0}
    slug = slug_of(style)
    bed, reason = None, ''
    text = str(topic or '').lower()
    for pattern, candidate in KEYWORD_BED:
        if re.search(pattern, text):
            bed, reason = candidate, f'topic keyword -> {candidate}'
            break
    if bed is None and slug in STYLE_BED:
        bed, reason = STYLE_BED[slug], f'style {slug} family mapping'
    if bed is None:
        bed, reason = 'documentary', 'default documentary bed'
    # Film mode leans cinematic unless the topic clearly says otherwise.
    if mode == 'film' and bed in ('corporate', 'lofi'):
        bed, reason = 'cinematic', reason + '; film mode leans cinematic'
    tempo = 1.06 if fmt == 'short-form' else 0.97
    return {'bed': bed, 'reason': reason + f'; {fmt} tempo x{tempo}',
            'tempoScale': tempo, 'label': BEDS[bed]['label'],
            'bpm': round(BEDS[bed]['bpm'] * tempo, 1), 'key': BEDS[bed]['key']}

def bed_choices():
    return [{'id': 'auto', 'label': 'Auto — match style and topic'},
            {'id': 'off', 'label': 'Off — narration only'}] + \
           [{'id': k, 'label': v['label']} for k, v in BEDS.items()]

def validate_bed(value):
    v = str(value or 'auto').strip().lower()
    if v not in ('auto', 'off') and v not in BEDS:
        raise ValueError('Choose a music bed from the list.')
    return v

def validate_volume(value, default=1.0):
    try: v = float(value)
    except (TypeError, ValueError): raise ValueError('Volume must be a number 0–1.5.')
    if not 0 <= v <= 1.5: raise ValueError('Volume must be 0–1.5.')
    return v

# --------------------------------------------------------------------- cues
MATERIAL_SFX = {  # style slug -> signature material sound for reveals
 'chalkboard':'chalk','whiteboard':'draw-line','sketchnote':'pencil','one-line':'draw-line',
 'marker-paper':'draw-line','ipad-sketch':'pencil','stick-explainer':'wood-block',
 'watercolor':'brush','ink-wash':'brush','impasto':'brush','urban-sketch':'pencil',
 'colored-pencil':'pencil','crayon-book':'crayon-scratch',  # crayon-world: guide says no scratch
 'paper-popup':'paper-flip','papercut-red':'paper-flip','vintage-collage':'paper-flip',
 'risograph':'stamp','silkscreen-poster':'stamp','woodcut':'stamp','engraving':'draw-line',
 'brick-toy':'wood-block','pixel-rpg':'cursor-move','microgame':'coin','game-show':'level-up',
 'dataviz':'chart-rise','map-explainer':'pop-pin','transit-map':'pop-pin',
 'caption-news':'scan-beep','news-package':'scan-beep','microscope':'scan-beep',
 'typewriter':'typewriter',
}
def derive_cues(scenes, style='', duration=0.0, fmt='long-form'):
    """Tasteful cues from scene starts/narration. scenes: dicts with
    start/end (or duration) and narration/text. Returns [(t, name)]."""
    slug = slug_of(style)
    cues = []
    starts = []
    t_cursor = 0.0
    for sc in scenes or []:
        start = float(sc.get('start', sc.get('startSec', t_cursor)) or 0)
        end = sc.get('end', sc.get('endSec'))
        dur = float(end) - start if end else float(sc.get('duration', sc.get('durationSec', 5)) or 5)
        starts.append((start, dur, str(sc.get('narration') or sc.get('text') or '')))
        t_cursor = start + dur
    total = duration or (starts[-1][0] + starts[-1][1] if starts else 0)
    if total <= 0: return []
    material = MATERIAL_SFX.get(slug)
    last_transition = -10.0; last_number = -20.0
    for i, (start, dur, text) in enumerate(starts):
        if i == 0 and fmt == 'long-form' and total > 60:
            cues.append((0.15, 'cinematic-hit'))
        # transition whoosh on some cuts only, min gap keeps it tasteful
        if i > 0 and start - last_transition >= 7.0 and i % 2 == 1:
            cues.append((max(0.0, start - 0.25), 'whoosh'))
            last_transition = start
        # reveal: material signature or soft pop, not every scene
        if i > 0 and i % 3 == 0:
            cues.append((start + 0.3, material or 'soft-pop'))
        # numbers in narration: counter ticks then a ding
        if re.search(r'\d', text) and dur > 3 and start - last_number >= 28.0:
            at = start + min(1.2, dur * 0.25)
            cues.append((at, 'ticks')); cues.append((at + 1.25, 'ding-number'))
            last_number = start
        if re.search(r'\b(map|route|city|country|island|coast)\b', text.lower()) and slug in ('map-explainer','transit-map'):
            cues.append((start + 0.8, 'pop-pin'))
    # payoff zone 75-90%: one reward sound, family-flavored
    payoff = total * 0.82
    reward = 'level-up' if slug in ('pixel-rpg','microgame','game-show','hd-2d') else \
             'success' if fmt == 'short-form' else 'chime'
    cues.append((payoff, reward))
    cues = sorted((round(max(0.0, t), 3), s) for t, s in cues if t < total - 0.3)
    clean = []
    for t, s in cues:
        if not any(s == s2 and abs(t - t2) < 1.2 for t2, s2 in clean[-6:]):
            clean.append((t, s))
    return clean

# --------------------------------------------------------------------- mix
def write_wav(path, x):
    x = np.clip(x, -1, 1)
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype(np.int16).tobytes())

def read_wav(path):
    with wave.open(str(path), 'rb') as w:
        n, ch, sw, sr = w.getnframes(), w.getnchannels(), w.getsampwidth(), w.getframerate()
        raw = w.readframes(n)
    dtype = {1: np.uint8, 2: np.int16, 4: np.int32}[sw]
    x = np.frombuffer(raw, dtype=dtype).astype(np.float64)
    x = x / (128 if sw == 1 else 32768 if sw == 2 else 2147483648)
    if sw == 1: x -= 1.0
    x = x.reshape(-1, ch)
    if ch == 1: x = np.column_stack([x[:, 0], x[:, 0]])
    if sr != SR:  # linear resample; narration masters are 48k in practice
        idx = np.linspace(0, len(x) - 1, int(len(x) * SR / sr))
        x = np.column_stack([np.interp(idx, np.arange(len(x)), x[:, c]) for c in range(2)])
    return x

def duck_gain(voice, depth_db=15.0, attack=0.04, release=0.45):
    """Sidechain gain envelope from voice level: music drops depth_db under
    speech, recovers in pauses. Smoothed, click-free."""
    mono = np.mean(np.abs(voice), axis=1)
    # 25 ms RMS-ish envelope via moving average on squared signal
    win = int(0.025 * SR)
    power = np.convolve(mono ** 2, np.ones(win) / win, mode='same')
    level_db = 10 * np.log10(power + 1e-12)
    # speech present above -42 dBFS RMS; map smoothly to duck amount
    amount = np.clip((level_db + 42) / 14, 0, 1)
    # attack/release smoothing (one-pole, different coefficients)
    gain = np.ones(len(amount)); cur = 1.0
    a_att = math.exp(-1 / (attack * SR)); a_rel = math.exp(-1 / (release * SR))
    target = 10 ** (-depth_db * amount / 20)
    for i in range(0, len(amount), 64):  # block-rate smoothing is inaudible here
        tgt = float(np.mean(target[i:i+64]))
        coef = a_att ** 64 if tgt < cur else a_rel ** 64
        cur = tgt + (cur - tgt) * coef
        gain[i:i+64] = cur
    # final smoothing pass removes block steps
    k = int(0.01 * SR)
    gain = np.convolve(gain, np.ones(k) / k, mode='same')
    return gain

def measure_loudness(path):
    """Integrated LUFS + true peak via ffmpeg loudnorm analysis."""
    r = subprocess.run(['ffmpeg', '-i', str(path), '-af',
                        'loudnorm=I=-14:TP=-1:LRA=11:print_format=json',
                        '-f', 'null', '-'], capture_output=True, text=True,
                       encoding='utf-8', errors='replace')
    m = re.search(r'\{[^{}]*"input_i"[^{}]*\}', r.stderr or '', re.S)
    if not m: return None
    try:
        d = json.loads(m.group(0))
        return {'integratedLufs': float(d['input_i']), 'truePeakDb': float(d['input_tp']),
                'lra': float(d['input_lra'])}
    except Exception:
        return None

def mix_audio(voice, bed_audio, cues, seed=1, music_volume=1.0, sfx_volume=1.0):
    """voice/bed stereo arrays same length; cues [(t,name)]. Returns mix
    before loudness normalization (ffmpeg loudnorm does final -14 LUFS)."""
    n = len(voice)
    mix = voice.copy()
    if bed_audio is not None and music_volume > 0:
        bed = bed_audio[:n] if len(bed_audio) >= n else np.pad(bed_audio, ((0, n - len(bed_audio)), (0, 0)))
        gain = duck_gain(voice, depth_db=15.0)
        mix += bed * gain[:, None] * music_volume
    if sfx_volume > 0:
        sfx_bus = np.zeros((n, 2))
        for i, (t, name) in enumerate(cues):
            if name not in SFX: continue
            sig = render_sfx(name, seed + i * 7)
            level = 10 ** (SFX[name][2] / 20) * sfx_volume
            place(sfx_bus, sig * level, t)
        # SFX also duck gently under voice so they never fight narration
        mix += sfx_bus * (0.35 + 0.65 * duck_gain(voice, depth_db=7.0))[:, None]
    return mix

def apply_sound_design(project, video, style='auto', topic='', fmt='long-form',
                       mode='fast', bed_override='auto', music_volume=1.0,
                       sfx_volume=1.0, scenes=None, narration=None):
    """Mix bed + cues under the narration and replace the video's audio
    track in place (video stream copied, AAC 128k, -14 LUFS, TP <= -1).
    Returns a report dict; writes reports/sound-design.json."""
    project, video = Path(project), Path(video)
    selection = select_bed(style, topic, fmt, mode, bed_override)
    seed = int(hashlib.sha256((project.name + str(topic)).encode()).hexdigest()[:6], 16)
    if narration is None:
        cand = project / 'production' / 'narration' / 'narration-master.wav'
        narration = cand if cand.is_file() else None
    if narration is None or not Path(narration).is_file():
        return {'applied': False, 'reason': 'narration master not found', **selection}
    voice = read_wav(narration)
    duration = len(voice) / SR
    bed_audio = None
    if selection['bed'] and music_volume > 0:
        bed_audio = render_bed(selection['bed'], duration, seed, selection['tempoScale'])
    if scenes is None:
        scenes = _load_scenes(project, fmt)
    cues = derive_cues(scenes, style, duration, fmt) if sfx_volume > 0 else []
    mixed = mix_audio(voice, bed_audio, cues, seed, music_volume, sfx_volume)
    tmp_wav = project / 'production' / 'sound-mix.wav'
    tmp_wav.parent.mkdir(parents=True, exist_ok=True)
    write_wav(tmp_wav, np.clip(mixed, -0.98, 0.98))
    tmp_mp4 = video.with_name(video.stem + '.sound-tmp.mp4')
    # two-pass loudnorm: measure, then linear-normalize to -14 LUFS / -1 TP
    measured = measure_loudness(tmp_wav)
    if measured:
        loud = (f"loudnorm=I=-14:TP=-1:LRA=11:measured_I={measured['integratedLufs']}"
                f":measured_TP={measured['truePeakDb']}:measured_LRA={measured['lra']}"
                f":measured_thresh=-24:offset=0:linear=true")
    else:
        loud = 'loudnorm=I=-14:TP=-1:LRA=11'
    has_subs = _has_subtitle_stream(video)
    cmd = ['ffmpeg', '-y', '-v', 'error', '-i', str(video), '-i', str(tmp_wav),
           '-map', '0:v', '-map', '1:a']
    if has_subs:
        cmd += ['-map', '0:s', '-c:s', 'mov_text']
    cmd += ['-c:v', 'copy', '-af', loud, '-c:a', 'aac', '-b:a', '128k',
            '-ar', '48000', '-shortest', '-movflags', '+faststart', str(tmp_mp4)]
    r = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace')
    if r.returncode or not tmp_mp4.is_file():
        tmp_mp4.unlink(missing_ok=True)
        return {'applied': False, 'reason': 'ffmpeg mix failed: ' + (r.stderr or '')[-400:], **selection}
    tmp_mp4.replace(video)
    final = measure_loudness(video)
    report = {'applied': True, **selection, 'cues': [{'t': t, 'sfx': s} for t, s in cues],
              'musicVolume': music_volume, 'sfxVolume': sfx_volume,
              'durationSec': round(duration, 3), 'loudness': final}
    (project / 'reports').mkdir(parents=True, exist_ok=True)
    (project / 'reports' / 'sound-design.json').write_text(
        json.dumps(report, indent=2), encoding='utf-8')
    return report

def _has_subtitle_stream(video):
    r = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 's',
                        '-show_entries', 'stream=index', '-of', 'csv=p=0', str(video)],
                       capture_output=True, text=True, encoding='utf-8', errors='replace')
    return bool((r.stdout or '').strip())

def _load_scenes(project, fmt):
    tag = 'short' if fmt == 'short-form' else 'long'
    for cand in [project / 'production' / f'timeline.{tag}.json',
                 project / 'direction' / f'storyboard.{tag}.json',
                 project / 'direction' / 'storyboard.json']:
        if cand.is_file():
            try:
                data = json.loads(cand.read_text(encoding='utf-8-sig'))
                scenes = data.get('scenes') or []
                if scenes: return scenes
            except Exception:
                pass
    # fall back to script beats with even timing handled by caller duration
    script = project / 'writing' / 'script.json'
    if script.is_file():
        try:
            data = json.loads(script.read_text(encoding='utf-8-sig'))
            beats = data.get('beats') or data.get('sections') or []
            return [{'narration': b.get('narration') or b.get('text') or ''} for b in beats]
        except Exception:
            pass
    return []

def catalog():
    return {'sfx': [{'name': k, 'family': v[0], 'levelDb': v[2]} for k, v in SFX.items()],
            'beds': [{'id': k, 'label': v['label'], 'key': v['key'], 'bpm': v['bpm']}
                     for k, v in BEDS.items()]}

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    sub = ap.add_subparsers(dest='cmd', required=True)
    sub.add_parser('catalog')
    p = sub.add_parser('select')
    p.add_argument('--style', default='auto'); p.add_argument('--topic', default='')
    p.add_argument('--format', default='long-form'); p.add_argument('--mode', default='fast')
    p.add_argument('--bed', default='auto')
    p = sub.add_parser('mix')
    p.add_argument('--project', required=True); p.add_argument('--video', required=True)
    p.add_argument('--style', default='auto'); p.add_argument('--topic', default='')
    p.add_argument('--format', default='long-form'); p.add_argument('--mode', default='fast')
    p.add_argument('--bed', default='auto')
    p.add_argument('--music-volume', type=float, default=1.0)
    p.add_argument('--sfx-volume', type=float, default=1.0)
    a = ap.parse_args()
    if a.cmd == 'catalog':
        print(json.dumps(catalog(), indent=2))
    elif a.cmd == 'select':
        print(json.dumps(select_bed(a.style, a.topic, a.format, a.mode, a.bed), indent=2))
    else:
        print(json.dumps(apply_sound_design(
            a.project, a.video, a.style, a.topic, a.format, a.mode, a.bed,
            a.music_volume, a.sfx_volume), indent=2))

if __name__ == '__main__':
    main()
