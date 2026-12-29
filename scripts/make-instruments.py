#!/usr/bin/env python3
"""Cuts the game's instruments out of a free sound bank, and packs a few public domain rags.

    python3 scripts/make-instruments.py MuseScore_General.sf2 rags/*.mid

Needs numpy and libfluidsynth. Writes src/samples.js (short notes, 4 bits per sample) and
src/rags.js (notes only). The bank is MuseScore_General, MIT license: licenses/instruments.md.
"""
import base64, ctypes, json, sys
from pathlib import Path
import numpy as np

RATE = 44100
# name: (bank, program, loudness of the touch, sample rate, seconds, sustained, notes)
PITCHED = {
    'steel': (0, 25, 92, 24000, 2.2, False, [40, 47, 53, 59, 65, 71, 78]),
    'muted': (0, 28, 100, 20000, .5, False, [45, 57, 69]),
    'drive': (0, 30, 100, 20000, 1.7, True, [40, 46, 52, 59, 66, 73]),
    'banjo': (0, 105, 100, 24000, 1.1, False, [50, 57, 64, 71, 78]),
    'upright': (0, 32, 100, 12000, 1.6, False, [28, 34, 40, 46]),
    'electric': (0, 33, 100, 12000, 1.6, False, [28, 34, 40, 46]),
    'piano': (0, 0, 84, 22050, 2.3, False, [33, 41, 49, 57, 65, 73, 81, 89]),
    'fiddle': (0, 40, 96, 24000, 1.9, True, [57, 63, 69, 75, 81, 87]),
    'sax': (0, 66, 92, 20000, 1.6, True, [48, 54, 60, 66, 72]),
    'harmonica': (0, 22, 92, 20000, 1.3, True, [60, 67, 74, 81]),
    'ensemble': (0, 48, 88, 16000, 2.6, True, [48, 56, 64, 72, 80]),
    'vibes': (0, 11, 90, 16000, 2.0, False, [60, 69, 78]),
    'glock': (0, 9, 90, 24000, 1.4, False, [84, 93]),
}
DRUMS = {  # name: (program, key, touch, rate, seconds)
    'kick': (0, 36, 112, 16000, .5), 'snare': (0, 38, 108, 24000, .45), 'clap': (0, 39, 100, 24000, .3),
    'hat': (0, 42, 96, 32000, .14), 'open': (0, 46, 96, 32000, .7), 'crash': (0, 49, 104, 28000, 2.2),
    'ride': (0, 51, 92, 32000, 1.3), 'tom': (0, 45, 108, 16000, .8), 'shaker': (0, 70, 100, 28000, .14),
    'brush': (40, 38, 100, 24000, .35), 'tap': (40, 40, 92, 24000, .4),
}

lib = ctypes.CDLL('libfluidsynth.so.3')
for name, result in dict(new_fluid_settings=ctypes.c_void_p, new_fluid_synth=ctypes.c_void_p).items():
    getattr(lib, name).restype = result
P, I = ctypes.c_void_p, ctypes.c_int
lib.new_fluid_synth.argtypes = [P]
lib.fluid_settings_setnum.argtypes = [P, ctypes.c_char_p, ctypes.c_double]
lib.fluid_settings_setint.argtypes = [P, ctypes.c_char_p, I]
lib.fluid_synth_sfload.argtypes = [P, ctypes.c_char_p, I]
lib.fluid_synth_program_select.argtypes = [P, I, I, I, I]
lib.fluid_synth_noteon.argtypes = [P, I, I, I]
lib.fluid_synth_all_sounds_off.argtypes = [P, I]
lib.fluid_synth_write_float.argtypes = [P, I, P, I, I, P, I, I]


def player(bank):
    s = lib.new_fluid_settings()
    lib.fluid_settings_setnum(s, b'synth.sample-rate', RATE)
    lib.fluid_settings_setnum(s, b'synth.gain', .5)
    lib.fluid_settings_setint(s, b'synth.reverb.active', 0)
    lib.fluid_settings_setint(s, b'synth.chorus.active', 0)
    synth = lib.new_fluid_synth(s)
    font = lib.fluid_synth_sfload(synth, str(bank).encode(), 1)
    assert font >= 0, 'cannot read the bank'

    def write(n):
        left, right = np.zeros(n, np.float32), np.zeros(n, np.float32)
        lib.fluid_synth_write_float(synth, n, left.ctypes.data, 0, 1, right.ctypes.data, 0, 1)
        return (left + right) / 2

    def note(bank_no, program, key, touch, seconds):
        lib.fluid_synth_all_sounds_off(synth, 0)
        write(8192)
        assert lib.fluid_synth_program_select(synth, 0, font, bank_no, program) == 0
        lib.fluid_synth_noteon(synth, 0, key, touch)
        return write(int(seconds * RATE))
    return note


def resample(x, rate):
    """Band-limited, by cutting the spectrum."""
    pad = np.concatenate([x, np.zeros(len(x) // 8)])
    n = int(round(len(pad) * rate / RATE))
    spectrum = np.fft.rfft(pad)[:n // 2 + 1]
    top = max(1, int(len(spectrum) * .06))
    spectrum[-top:] *= np.linspace(1, 0, top)
    return np.fft.irfft(spectrum, n)[:int(len(x) * rate / RATE)] * n / len(pad)


def trim(x):
    start = np.argmax(np.abs(x) > np.abs(x).max() * .012)
    return x[max(0, start - 40):]


def looped(x, rate, seconds):
    """The end of a held note runs back into its middle without a seam."""
    end = int(seconds * rate)
    fade = int(.09 * rate)
    window = x[end - fade:end]
    best, start = -9, 0
    for a in range(int(.42 * rate), end - int(.55 * rate)):
        part = x[a - fade:a]
        score = np.dot(part, window) / (np.linalg.norm(part) * np.linalg.norm(window) + 1e-9)
        if score > best:
            best, start = score, a
    out = x[:end].copy()
    ramp = np.linspace(0, 1, fade)
    out[end - fade:] = window * np.sqrt(1 - ramp if best < .5 else (1 - ramp) ** 2) + x[start - fade:start] * np.sqrt(ramp if best < .5 else ramp ** 2)
    return out, start, best


STEPS = [int(7 * 1.1 ** i + .5) for i in range(89)]
STEPS = [min(32767, s) for s in STEPS]
MOVE = [-1, -1, -1, -1, 2, 4, 6, 8]


def pack(x):
    """IMA style: four bits hold the way to the next sample."""
    guess, at, codes = 0, 0, []
    for v in np.clip(x * 32767, -32767, 32767).astype(int):
        step, diff, code = STEPS[at], v - guess, 0
        if diff < 0:
            code, diff = 8, -diff
        q = min(7, diff * 4 // step)
        code |= q
        d = (2 * q + 1) * step // 8
        guess = max(-32768, min(32767, guess - d if code & 8 else guess + d))
        at = max(0, min(88, at + MOVE[q]))
        codes.append((code, guess))
    c = [a for a, _ in codes] + [0] * (len(codes) % 2)
    back = np.array([g for _, g in codes]) / 32767
    noise = 10 * np.log10(np.sum(x ** 2) / (np.sum((x - back) ** 2) + 1e-12))
    return bytes(c[i] | c[i + 1] << 4 for i in range(0, len(c), 2)), noise


def heard(x, rate, key):
    """Cents between the sound and the key it should be, near the key."""
    f = 440 * 2 ** ((key - 69) / 12)
    part = x[int(.12 * rate):int(.12 * rate) + int(.4 * rate)]
    size = 1 << 19
    spectrum = np.abs(np.fft.rfft(part * np.hanning(len(part)), size))
    hz = np.fft.rfftfreq(size, 1 / rate)
    total = np.zeros(241)
    cents = np.arange(-120, 121)
    for h in (1, 2, 3, 4):
        if f * h * 1.08 < rate / 2:
            total += np.interp(f * h * 2 ** (cents / 1200), hz, spectrum)
    return int(cents[total.argmax()])


def instruments(bank):
    note, data, table = player(bank), bytearray(), {}

    def add(name, key, x, rate, loop=0):
        peak = np.abs(x).max()
        x = x / peak * .97
        fade = int(.03 * rate) if not loop else 0
        if fade:
            x[-fade:] *= np.linspace(1, 0, fade)
        packed, noise = pack(x)
        table.setdefault(name, []).append([key, rate, len(data), len(x), loop])
        data.extend(packed)
        return noise
    for name, (bank_no, program, touch, rate, seconds, held, keys) in PITCHED.items():
        report = []
        for key in keys:
            x = trim(resample(note(bank_no, program, key, touch, seconds + 1), rate))
            loop = 0
            if held:
                x, loop, match = looped(x, rate, seconds)
            else:
                x = x[:int(seconds * rate)].copy()
                x *= np.minimum(1, np.linspace(6, 0, len(x))) ** 1.5
            off = heard(x, rate, key)
            noise = add(name, key, x, rate, loop)
            report.append(f'{key}:{off:+d}c {noise:.0f}dB' + (f' loop {match:.2f}' if held else ''))
        print(name.ljust(10), '  '.join(report))
    for name, (program, key, touch, rate, seconds) in DRUMS.items():
        x = trim(resample(note(128, program, key, touch, seconds + .3), rate))[:int(seconds * rate)].copy()
        print(name.ljust(10), f'{add(name, 0, x, rate):.0f}dB')
    return bytes(data), table


def midi(path):
    """Notes as [beat, key, length], and the tempo."""
    d = Path(path).read_bytes()
    word = lambda i, n: int.from_bytes(d[i:i + n], 'big')
    division, at, notes, tempo = word(12, 2), 14, [], None
    for _ in range(word(10, 2)):
        end, at = at + 8 + word(at + 4, 4), at + 8
        t, status, open_ = 0, 0, {}

        def number():
            nonlocal at
            v = 0
            while True:
                b = d[at]
                at += 1
                v = v << 7 | b & 127
                if b < 128:
                    return v
        while at < end:
            t += number()
            if d[at] & 128:
                status = d[at]
                at += 1
            if status == 255:
                kind = d[at]
                at += 1
                n = number()
                if kind == 81 and tempo is None:
                    tempo = word(at, n)
                at += n
            elif status in (240, 247):
                n = number()
                at += n
            elif status >> 4 in (12, 13):
                at += 1
            else:
                key, v = d[at], d[at + 1]
                at += 2
                if status >> 4 == 9 and v:
                    open_.setdefault(key, []).append(t)
                elif status >> 4 in (8, 9) and open_.get(key):
                    s = open_[key].pop(0)
                    notes.append((s / division, key, (t - s) / division))
        at = end
    return sorted(set(notes)), tempo or 500000


if __name__ == '__main__':
    bank, *files = sys.argv[1:]
    src = Path(__file__).resolve().parent.parent / 'src'
    data, table = instruments(bank)
    head = '// Made by scripts/make-instruments.py. Do not edit by hand. Credits: licenses/instruments.md\n'
    (src / 'samples.js').write_text(
        head + '// name: [key, samples per second, first byte, samples, loop start]\nexport const table=' + json.dumps(table, separators=(',', ':'))
        + '\nexport const data="' + base64.b64encode(data).decode() + '"\n')
    print('instruments', len(data), 'bytes')
    songs = []
    for f in files:
        notes, tempo = midi(f)
        # Twenty-fourths of a beat: fine enough for sixteenths and for triplets.
        flat, last = [], 0
        for beat, key, length in notes:
            q = round(beat * 24)
            flat += [q - last, key, max(2, round(length * 24))]
            last = q
        songs.append({'id': Path(f).stem, 'beat': round(tempo / 1e6, 3), 'notes': flat})
        print(Path(f).stem, len(notes), 'notes', round(last / 24), 'beats', round(last / 24 * tempo / 1e6), 's')
    if songs:
        (src / 'rags.js').write_text(head + '// Notes in threes: twenty-fourths of a beat since the last one, key, length.\nexport const rags=' + json.dumps(songs, separators=(',', ':')) + '\n')
