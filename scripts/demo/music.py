"""Synthesizes the demo video's soundtrack: soft pads, a low bass and a sparse bell arpeggio, with reverb.

Original work, generated entirely by this script (no samples). Usage: python3 music.py <seconds> <out.wav>
"""

import sys
import wave

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

RATE = 48000
SECONDS = float(sys.argv[1]) if len(sys.argv) > 1 else 60.0
OUT = sys.argv[2] if len(sys.argv) > 2 else "music.wav"
BEAT = 60 / 66  # 66 bpm
BAR = 4 * BEAT
rng = np.random.default_rng(7)


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


# One chord per bar, as MIDI notes: Dmaj9, Bm11, Gmaj7#11, A6sus, then a variation.
PROGRESSION = [
    [50, 57, 61, 64, 66],
    [47, 54, 61, 62, 64],
    [43, 50, 54, 61, 62],
    [45, 52, 54, 59, 64],
    [50, 57, 61, 64, 69],
    [47, 54, 57, 62, 66],
    [43, 50, 57, 59, 66],
    [45, 52, 57, 59, 61],
]

n = int(SECONDS * RATE) + RATE * 4
left = np.zeros(n)
right = np.zeros(n)
t_all = np.arange(n) / RATE


def envelope(length, attack, release):
    env = np.ones(length)
    a = min(int(attack * RATE), length)
    r = min(int(release * RATE), length - a)
    env[:a] = np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    if r:
        env[-r:] = np.cos(np.linspace(0, np.pi / 2, r)) ** 2
    return env


def add(signal, start, pan=0.0, gain=1.0):
    i = int(start * RATE)
    j = min(i + len(signal), n)
    signal = signal[: j - i] * gain
    left[i:j] += signal * np.sqrt((1 - pan) / 2)
    right[i:j] += signal * np.sqrt((1 + pan) / 2)


bars = int(np.ceil(SECONDS / BAR))
lowpass = butter(2, 2400, "low", fs=RATE, output="sos")
for bar in range(bars):
    chord = PROGRESSION[bar % len(PROGRESSION)]
    start = bar * BAR
    length = int((BAR + 2.0) * RATE)
    t = np.arange(length) / RATE
    pad = np.zeros(length)
    for k, note in enumerate(chord[1:]):
        f = hz(note)
        for detune in (-0.12, 0.12):
            ff = f * 2 ** (detune / 12)
            phase = rng.uniform(0, 2 * np.pi)
            pad += np.sin(2 * np.pi * ff * t + phase) + 0.25 * np.sin(4 * np.pi * ff * t + phase) + 0.08 * np.sin(6 * np.pi * ff * t)
    pad = sosfilt(lowpass, pad) * envelope(length, 1.6, 2.2)
    add(pad, start, pan=-0.25 if bar % 2 else 0.25, gain=0.045)

    bass = np.sin(2 * np.pi * hz(chord[0]) * t) + 0.3 * np.sin(2 * np.pi * hz(chord[0] + 12) * t)
    add(bass * envelope(length, 0.4, 2.0), start, gain=0.05)

    # The bell arpeggio enters after two bars and plays on some eighth notes, never two in a row.
    if bar >= 2:
        last = -2
        for step in range(8):
            if step - last < 2 or rng.random() > 0.55:
                continue
            last = step
            note = chord[1 + rng.integers(0, len(chord) - 1)] + 12
            f = hz(note)
            length_b = int(2.5 * RATE)
            tb = np.arange(length_b) / RATE
            bell = np.sin(2 * np.pi * f * tb + 0.6 * np.exp(-tb * 3) * np.sin(2 * np.pi * f * 2 * tb)) * np.exp(-tb * 2.2)
            bell *= envelope(length_b, 0.004, 0.3)
            add(bell, start + step * BEAT / 2, pan=rng.uniform(-0.6, 0.6), gain=0.16)

# A long stereo reverb from decaying noise.
ir_len = int(3.0 * RATE)
decay = np.exp(-np.arange(ir_len) / RATE * 2.3)
ir_l = rng.standard_normal(ir_len) * decay
ir_r = rng.standard_normal(ir_len) * decay
ir_l /= np.sqrt(np.sum(ir_l**2))
ir_r /= np.sqrt(np.sum(ir_r**2))
wet_l = fftconvolve(left, ir_l)[:n]
wet_r = fftconvolve(right, ir_r)[:n]
mix_l = 0.7 * left + 0.45 * wet_l
mix_r = 0.7 * right + 0.45 * wet_r

end = int(SECONDS * RATE)
highpass = butter(2, 45, "high", fs=RATE, output="sos")
stereo = np.stack([sosfilt(highpass, mix_l[:end]), sosfilt(highpass, mix_r[:end])], axis=1)
stereo /= np.max(np.abs(stereo)) / 0.8
with wave.open(OUT, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(RATE)
    w.writeframes((stereo * 32767).astype("<i2").tobytes())
print(f"{OUT}: {SECONDS:.1f}s")
