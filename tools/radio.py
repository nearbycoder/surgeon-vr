"""Makes the motor loops and the theatre radio. Optional: builds use the checked-in files.

    python tools/radio.py     # needs numpy and ffmpeg

The motors are seamless grains of the recorded Foley, so a saw can run for as
long as somebody holds the trigger. The bossa nova on the radio is written out
below, note by note, and synthesized here.
"""
import json
import pathlib
import re
import subprocess

import numpy as np

RATE = 24000
out = pathlib.Path('web/audio')
rng = np.random.default_rng(1986)


def decode(path):
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', str(path), '-f', 's16le', '-ac', '1', '-ar', str(RATE), '-'],
        stdout=subprocess.PIPE, check=True).stdout
    return np.frombuffer(raw, '<i2') / 32768


def encode(name, x, bitrate):
    pcm = (np.clip(x, -1, 1) * 32000).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', '-',
        '-c:a', 'libmp3lame', '-b:a', bitrate, str(out / (name + '.mp3'))], input=pcm, check=True)


def motors():
    foley = decode(out / 'foley.mp3')
    cues = json.loads(re.search(r'\[\[.*\]\]', (out / 'cues.js').read_text()).group())
    # tool: the steady part of its cue, in seconds, and the length of a grain
    steady = {'saw': (4, .05, .88, .22), 'drill': (5, .08, .44, .17), 'suction': (6, 1.95, 2.68, .30), 'laser': (13, .08, .56, .20), 'charge': (9, .50, 1.12, .22)}
    span, pad = int(2.0 * RATE), int(.15 * RATE)
    tape, rows = [], []
    at = 0
    for name, (cue, a, b, grain) in steady.items():
        start = cues[cue][0]
        src = foley[int((start + a) * RATE):int((start + b) * RATE)]
        n = int(grain * RATE)
        hop = n // 2
        count = span // hop
        loop = np.zeros(span)
        window = np.sin(np.pi * (np.arange(n) + .5) / n)
        for k in range(count):
            i = rng.integers(0, len(src) - n)
            where = (int(k * span / count) + np.arange(n)) % span
            loop[where] += src[i:i + n] * window
        loop *= .14 / np.sqrt((loop ** 2).mean())
        tape.append(np.concatenate([loop[-pad:], loop, loop[:pad]]))
        rows.append(f'  {name}: [{(at + pad) / RATE:.4f}, {(at + pad + span) / RATE:.4f}]')
        at += span + 2 * pad
    encode('motors', np.concatenate(tape), '56k')
    return rows


BPM = 116
BEAT = 60 / BPM
BARS = 16
CHORDS = [  # bass note, then the voicing
    (38, [53, 57, 60, 64]), (38, [53, 57, 60, 64]), (43, [53, 57, 59, 64]), (43, [53, 56, 59, 64]),
    (36, [52, 55, 59, 62]), (36, [52, 55, 59, 62]), (45, [55, 58, 61, 65]), (45, [55, 58, 61, 64]),
    (38, [53, 57, 60, 64]), (43, [53, 57, 59, 64]), (40, [55, 59, 62, 66]), (45, [55, 58, 61, 65]),
    (38, [53, 57, 60, 64]), (43, [53, 56, 59, 63]), (36, [52, 57, 62, 67]), (45, [55, 58, 61, 65]),
]
TUNE = [  # beat, note, beats. A tune for people who are already lying down.
    (0, 76, 1.5), (1.5, 77, .5), (2, 76, 1), (3, 72, 1), (4.5, 69, .5), (5, 72, 1), (6, 76, 2),
    (8, 74, 1.5), (9.5, 76, .5), (10, 74, 1), (11, 71, 1), (12.5, 68, .5), (13, 71, 1), (14, 74, 2),
    (16, 71, 1.5), (17.5, 72, .5), (18, 74, 1), (19, 79, 2.5), (22, 76, 1.5),
    (24, 77, 1), (25, 76, .5), (25.5, 73, 1.5), (27.5, 70, .5), (28, 73, 1), (29, 76, 2.5),
    (32, 81, 1.5), (33.5, 79, .5), (34, 77, 1), (35, 76, 1), (36, 74, 1.5), (37.5, 76, .5), (38, 77, 1), (39, 79, 1),
    (40, 78, 1.5), (41.5, 76, .5), (42, 74, 1), (43, 71, 1), (44, 70, 1), (45, 73, .5), (45.5, 76, 2),
    (48, 77, .5), (48.5, 76, .5), (49, 74, .5), (49.5, 72, 1), (51, 69, 1), (52, 68, 1.5), (53.5, 71, .5), (54, 75, 2),
    (56, 74, 1), (57, 76, .5), (57.5, 79, 2.5), (61, 73, .5), (61.5, 74, .5), (62, 75, 1.5),
]


def radio():
    n = int(BARS * 4 * BEAT * RATE)
    mix = np.zeros(n)

    def add(beat, sound, gain):
        mix[(int(beat * BEAT * RATE) + np.arange(len(sound))) % n] += sound * gain

    def tone(note, beats, partials, attack=.004, decay=2.2):
        t = np.arange(int((beats * BEAT + .35) * RATE)) / RATE
        f = 440 * 2 ** ((note - 69) / 12)
        x = sum(a * np.sin(2 * np.pi * f * m * t + p) * np.exp(-t * d) for m, a, d, p in partials)
        gate = np.minimum(1, t / attack) * np.where(t < beats * BEAT, 1, np.exp(-(t - beats * BEAT) * 22))
        return x * np.exp(-t * decay * .5) * gate

    keys = [(1, 1, 0, 0), (2, .34, 1.8, .3), (3, .15, 3.2, .1), (7, .09, 14, 0)]
    bass = [(1, 1, 0, 0), (2, .5, 2.5, 0), (3, .18, 5, 0)]
    vibes = [(1, 1, 0, 0), (4, .30, 5, 0), (10, .06, 18, 0)]
    for bar, (root, voicing) in enumerate(CHORDS):
        b = bar * 4
        for beat, note, long in ((0, root, 1.4), (1.5, root + 7, .5), (2, root + 7, 1.4), (3.5, root, .5)):
            add(b + beat, tone(note, long, bass, .008, 2.5), .27)
        for beat, long in (((0, .4), (1, .3), (2.5, .9)) if bar % 2 == 0 else ((.5, .4), (1.5, .4), (3, .7))):
            for note in voicing: add(b + beat + rng.normal(0, .012), tone(note, long, keys, .003, 3.5), .052)
        for k in range(8):
            t = np.arange(int(.07 * RATE)) / RATE
            hiss = np.diff(rng.normal(0, 1, len(t) + 1)) * np.exp(-t * 62) * np.minimum(1, t / .012)
            add(b + k / 2 + (.03 if k % 2 else 0), hiss, .040 if k % 2 == 0 else .024)
        for beat in ((0, 1.5, 3) if bar % 2 == 0 else (1, 2.5)):
            t = np.arange(int(.06 * RATE)) / RATE
            add(b + beat, (np.sin(2 * np.pi * 1720 * t) + .6 * np.sin(2 * np.pi * 2580 * t)) * np.exp(-t * 95), .10)
    for beat, note, long in TUNE:
        x = tone(note, long, vibes, .002, 1.7)
        t = np.arange(len(x)) / RATE
        add(beat, x * (1 + .22 * np.sin(2 * np.pi * 5.6 * t)), .15)
    # A small speaker, high on a tiled wall.
    f = np.fft.rfftfreq(n, 1 / RATE)
    shape = 1 / np.sqrt(1 + (210 / np.maximum(f, 1)) ** 4) / np.sqrt(1 + (f / 4600) ** 6)
    shape *= 1 + .7 * np.exp(-((np.log2(np.maximum(f, 1) / 1500)) / .55) ** 2)
    room = np.zeros(n)
    room[0] = 1
    for ms, g in ((17, .34), (29, .25), (43, .19), (71, .11)): room[int(ms * RATE / 1000)] = g
    mix = np.fft.irfft(np.fft.rfft(mix) * shape * np.fft.rfft(room), n)
    mix = np.tanh(mix / np.abs(mix).max() * 1.7)
    mix *= .13 / np.sqrt((mix ** 2).mean())
    pad = int(.2 * RATE)
    encode('radio', np.concatenate([mix[-pad:], mix, mix[:pad]]), '64k')
    return f'export const radio = [{pad / RATE:.4f}, {(pad + n) / RATE:.4f}]'


rows = motors()
tail = radio()
(out / 'loops.js').write_text('// Where each loop starts and ends, in seconds. Made by tools/radio.py.\nexport const motors = {\n'
    + ',\n'.join(rows) + '\n}\n' + tail + '\n')
print((out / 'loops.js').read_text())
