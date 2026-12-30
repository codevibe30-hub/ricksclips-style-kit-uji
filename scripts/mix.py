#!/usr/bin/env python3
"""Mix VO Speko Puck (atempo 1.38) + musik synth baru (pluck pentatonik) + SFX synth.
Pola cue-table kit ricksclips-style-kit. Output mix_raw.wav + words_scaled.json."""
import json, subprocess, wave, os
import numpy as np

ROOT = os.path.expanduser("~/workspace/ricksclips-style-kit-uji")
SR = 48000
SPEED = 1.38
timing = json.load(open(f"{ROOT}/timing.json"))
DUR = timing["total"] / SPEED
N = int(DUR * SR)
rng = np.random.default_rng(30)
voice = np.zeros(N, np.float32)

for s in timing["sentences"]:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", f"{ROOT}/voice/s{s['i']:02d}.wav",
                          "-af", f"atempo={SPEED},acompressor=threshold=-18dB:ratio=3:attack=5:release=120",
                          "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout
    v = np.frombuffer(raw, np.float32)
    i0 = int(s["start"] / SPEED * SR); j = min(N, i0 + len(v))
    voice[i0:j] += v[: j - i0]

words = [{"w": w["w"], "s": round(w["s"] / SPEED, 3), "e": round(w["e"] / SPEED, 3)}
         for s in timing["sentences"] for w in s["words"]]
json.dump(words, open(f"{ROOT}/words_scaled.json", "w"), ensure_ascii=False)

def lp_fast(x, cutoff):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 / (1 + (f / cutoff) ** 4); return np.fft.irfft(X, len(x)).astype(np.float32)
def hp_fast(x, cutoff):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 - 1 / (1 + (f / cutoff) ** 4); return np.fft.irfft(X, len(x)).astype(np.float32)
def place(buf, sig, t0, gain=1.0):
    i = int(t0 * SR); j = min(N, i + len(sig))
    if i < N and j > i: buf[i:j] += sig[: j - i] * gain
midi = lambda m: 440 * 2 ** ((m - 69) / 12)
def env(n, a=0.005, r=0.2):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / r)

# musik baru: pluck pentatonik ceria, tempo naik saat antrean, turun malam, hujan lembut
music = np.zeros(N, np.float32)
def pluck(f, dur=0.4, bright=0.45):
    n = int(dur * SR); t = np.arange(n) / SR
    s = sum((bright ** k) * np.sin(2 * np.pi * f * (k + 1) * t) / (k + 1) for k in range(6))
    return (s * env(n, 0.003, dur * 0.4)).astype(np.float32)
def drum(kind):
    if kind == "kick":
        n = int(0.3 * SR); t = np.arange(n) / SR; f = 55 + 85 * np.exp(-t * 30)
        return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 10)).astype(np.float32)
    n = int(0.15 * SR); t = np.arange(n) / SR
    return hp_fast((rng.standard_normal(n) * np.exp(-t * 30) * 0.55).astype(np.float32), 350)
def gong(m=45, dur=2.2):
    n = int(dur * SR); t = np.arange(n) / SR; f = midi(m)
    s = sum(np.sin(2 * np.pi * f * k * t) / k ** 1.6 for k in [1, 2.02, 2.94, 4.2])
    return (s * np.minimum(1, t / 0.02) * np.exp(-t / 0.9)).astype(np.float32)

SENT_T = [s["start"] / SPEED for s in timing["sentences"]]
prog = [(62, [62, 66, 69]), (57, [57, 62, 66]), (59, [59, 62, 66]), (57, [57, 61, 64])]  # D Bm G A-ish pentatonik
BPM = 112; beat = 60 / BPM; bar = 0; tt = 0.0
while tt < DUR - 0.4:
    night = SENT_T[8] <= tt < SENT_T[10]
    rain = SENT_T[12] <= tt < SENT_T[14]
    root, ch = prog[bar % 4]
    gain = 0.055 if night else 0.085 if rain else 0.1
    if bar % 4 == 0: place(music, gong(root - 17, 2.6), tt, 0.16 if not night else 0.1)
    for b in range(4):
        tb = tt + b * beat
        if tb >= DUR - 0.3: break
        if not night:
            place(music, drum("kick" if b % 2 == 0 else "snare"), tb, 0.4 if b % 2 == 0 else 0.22)
        place(music, pluck(midi(root - 12), 0.42, 0.4), tb, 0.3)
        place(music, pluck(midi(ch[(b + bar) % 3] + 12), 0.26, 0.55), tb + beat / 2, gain * 1.5)
        if not night and (b + bar) % 3 == 0:
            place(music, pluck(midi(ch[(b + 1) % 3] + 24), 0.2, 0.6), tb + beat * 0.75, gain)
    tt += beat * 4; bar += 1
fade = int(0.5 * SR); music[-fade:] *= np.linspace(1, 0, fade)

# SFX synth cue table per kalimat
sfx = np.zeros(N, np.float32)
def noise(d): return rng.standard_normal(int(d * SR)).astype(np.float32)
def whoosh(d=0.5):
    n = int(d * SR); t = np.arange(n) / SR
    return (lp_fast(noise(d), 1500) * np.sin(np.pi * t / d) ** 2 * 0.6).astype(np.float32)
def ting(f0=2093):
    n = int(1.0 * SR); t = np.arange(n) / SR
    return (sum(np.sin(2 * np.pi * f * t) * np.exp(-t * k) for f, k in [(f0, 4), (f0 * 1.5, 6), (f0 * 2, 8)]) * 0.28).astype(np.float32)
def thunk(f0=95, d=0.32):
    n = int(d * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * f0 * t * (1 + 0.6 * np.exp(-t * 40))) * np.exp(-t * 14) + lp_fast(noise(d), 1100) * np.exp(-t * 30) * 0.5).astype(np.float32)
def splash(d=0.9):
    n = int(d * SR); t = np.arange(n) / SR
    return (lp_fast(noise(d), 3800) * np.exp(-t * 4) + lp_fast(noise(d), 420) * np.exp(-t * 7) * 1.4).astype(np.float32)
def rain_noise(d):
    n = int(d * SR); t = np.arange(n) / SR
    s = hp_fast(lp_fast(noise(d), 6500), 900) * 0.5 + lp_fast(noise(d), 700) * 0.35
    return (s * np.minimum(1, t / 0.5) * np.minimum(1, (d - t) / 0.6)).astype(np.float32)
def creak(d=0.6, f0=130):
    n = int(d * SR); t = np.arange(n) / SR
    rate = f0 * (1 + 0.35 * np.sin(2 * np.pi * 1.3 * t / d))
    ph = np.cumsum(rate) / SR; pulses = (np.mod(ph, 1) < 0.08).astype(np.float32)
    return hp_fast(lp_fast(pulses * 0.8, 2200) * np.sin(np.pi * t / d), 200) * 2.2
def sting():
    n = int(1.8 * SR); t = np.arange(n) / SR
    low = np.sin(2 * np.pi * 43 * t) * np.exp(-t * 1.6) * 1.1
    hit = lp_fast(noise(1.8), 900) * np.exp(-t * 6) * 0.7
    return (low + hit).astype(np.float32)
def birds(d=2.4):
    out = np.zeros(int(d * SR), np.float32)
    for k in range(5):
        f0 = rng.uniform(2400, 3400); n = int(0.16 * SR); t = np.arange(n) / SR
        chirp = np.sin(2 * np.pi * (f0 + 700 * np.sin(2 * np.pi * 18 * t)) * t) * np.sin(np.pi * t / 0.16) ** 2 * 0.12
        i = int(rng.uniform(0, d - 0.2) * SR); out[i:i + n] += chirp
    return out

place(sfx, whoosh(0.6), 0.15, 0.5)
place(sfx, ting(), SENT_T[0] + 2.0, 0.6)                 # koin Rp500
place(sfx, thunk(80), SENT_T[1] + 1.2, 0.7)              # ember sumur kosong
place(sfx, birds(), SENT_T[2], 0.8)                      # subuh
place(sfx, creak(0.9, 110), SENT_T[2] + 1.8, 0.8)        # tutup gentong dibuka
place(sfx, splash(0.8), SENT_T[3] + 0.8, 0.55)           # gayung air
place(sfx, ting(1568), SENT_T[3] + 2.6, 0.45)
for k in range(4): place(sfx, ting(1760 + k * 220), SENT_T[5] + 0.5 + k * 0.55, 0.35)  # antrean koin
for k in range(5): place(sfx, ting(2093 + k * 180), SENT_T[6] + 1.0 + k * 0.5, 0.4)    # penghasilan naik
place(sfx, creak(0.7, 150), SENT_T[7] + 0.4, 0.6)        # Pak RT curiga
place(sfx, creak(0.8, 95), SENT_T[8] + 1.0, 0.85)        # dahan mangga
place(sfx, sting(), SENT_T[9] + 0.55, 0.8)               # reveal talang bocor
place(sfx, splash(1.1), SENT_T[9] + 1.3, 0.6)
place(sfx, ting(), SENT_T[10] + 2.2, 0.5)
for k in range(4): place(sfx, ting(1568 + k * 260), SENT_T[11] + 0.6 + k * 0.6, 0.38)  # uang kembali
place(sfx, rain_noise(SENT_T[14] - SENT_T[12] + 0.4), SENT_T[12], 0.85)               # hujan deras
place(sfx, splash(1.4), SENT_T[12] + 0.3, 0.7)
place(sfx, birds(3.0), SENT_T[14], 0.9)                  # pagi es teh
place(sfx, ting(2637), DUR - 1.1, 0.5)

ve = np.abs(voice); k = int(0.05 * SR)
ve = np.convolve(ve, np.ones(k) / k, "same"); duck = 1 - 0.45 * np.clip(ve / (ve.max() * 0.25), 0, 1)
mix = voice * 1.05 + music * duck * 0.85 + sfx * 0.5
mix = np.tanh(mix * 0.95) / np.tanh(0.95)
fade = int(0.05 * SR); mix[-fade:] *= np.linspace(1, 0, fade)
pcm = (np.clip(mix, -1, 1) * 32767).astype(np.int16)
with wave.open(f"{ROOT}/mix_raw.wav", "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print("mix ok", round(DUR, 2), "s words", len(words))
