# Procedural Americana bed for the trailer: plucked arpeggios over
# G-C-D-Em (day) with soft”brush” noise, synthesized with the stdlib only.
# No samples, nothing to license — the same philosophy as the game score.
#
#   python3 trailer/music.py [seconds] [out.wav]

import math
import random
import struct
import sys
import wave

SECONDS = float(sys.argv[1]) if len(sys.argv) > 1 else 80
OUT = sys.argv[2] if len(sys.argv) > 2 else "renders/trailer/music.wav"
SR = 44100
BPM = 92
BEAT = 60 / BPM
# midi roots per bar: G C D Em, resolving home every 4 bars
PROG = [[43, 55, 59, 62, 67], [48, 52, 55, 60, 64], [50, 54, 57, 62, 66], [52, 55, 59, 64, 67]]

rng = random.Random(7)
n = int(SECONDS * SR)
buf = [0.0] * n


def add_pluck(start_s, midi, vol=0.2, decay=2.2):
    f = 440 * 2 ** ((midi - 69) / 12)
    i0 = int(start_s * SR)
    length = int(1.4 * SR)
    for i in range(length):
        if i0 + i >= n:
            break
        t = i / SR
        env = math.exp(-decay * t)
        buf[i0 + i] += vol * env * (0.72 * math.sin(2 * math.pi * f * t)
                                     + 0.28 * math.sin(2 * math.pi * f * 2 * t)
                                     + 0.08 * math.sin(2 * math.pi * f * 3 * t))


def add_brush(start_s, vol=0.05, dur=0.16):
    i0 = int(start_s * SR)
    length = int(dur * SR)
    lp = 0.0
    for i in range(length):
        if i0 + i >= n:
            break
        lp = lp * 0.72 + rng.uniform(-1, 1) * 0.28
        buf[i0 + i] += vol * lp * math.sin(math.pi * i / length)


bar = 0
t = 0.3
while t < SECONDS - 1:
    chord = PROG[bar % 4]
    # bass root on 1 and 3
    add_pluck(t, chord[0], 0.30, 1.6)
    add_pluck(t + 2 * BEAT, chord[0] + 7, 0.20, 1.8)
    # arpeggio eighths, order wanders a little like a fingerpicked part
    order = [1, 2, 3, 4, 3, 2, 4, 3]
    for e in range(8):
        add_pluck(t + e * BEAT / 2, chord[order[e]], 0.13, 2.6)
    add_brush(t + BEAT, 0.045)
    add_brush(t + 3 * BEAT, 0.055)
    t += 4 * BEAT
    bar += 1

peak = max(1e-6, max(abs(v) for v in buf))
gain = 0.55 / peak
frames = bytearray()
for v in buf:
    frames += struct.pack("<h", int(max(-32767, min(32767, v * gain * 32767))))
with wave.open(OUT, "wb") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(bytes(frames))
print("wrote", OUT, SECONDS, "s")
