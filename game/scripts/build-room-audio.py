"""Build the on-demand reading and dining effects with Python and ffmpeg.

Pass a directory containing the unmodified downloads listed below.
The shipped game uses the small local bank and never needs the source files.
"""
import argparse
import array
import hashlib
import io
import json
import math
from pathlib import Path
import random
import subprocess
import sys
import tempfile
import zipfile

TARGET = Path(__file__).resolve().parents[1] / "dist/assets/audio"
RATE = 24000
# CC0. Original authors and landing pages are in assets/audio/credits.txt.
SOURCES = [
    ("https://opengameart.org/sites/default/files/BookFlip_SFX.zip",
     "aa59a4f7a1f0aa1d1cbcb9561cf1120f2cc66a07ff49b7cc7dc8810ccb9646fe"),
    ("https://opengameart.org/sites/default/files/pencil.zip",
     "e944c3a6261b4eda793247e90e0905a9b3a2bec48a4fab44fdd63a08109cd28a"),
    ("https://cdn.freesound.org/previews/382/382028_7039112-hq.mp3",
     "3cdeaea8436135628910bf2b7de59e3e20c58ebaba33538c43e9967cbeb907da"),
    ("https://cdn.freesound.org/previews/565/565645_6652872-hq.mp3",
     "83423e46d3ba602474a758aa768272174e0e3e100f1febdad753b8c99841e916"),
    ("https://cdn.freesound.org/previews/568/568758_485650-hq.mp3",
     "1204d8c41d7ebe09365b44b15ed4c2d9be47069ec9b3a2cc9f9015dd03bfd4d8"),
    ("https://cdn.freesound.org/previews/272/272022_5165013-hq.mp3",
     "11ebe295db36e29f01f0918038a9de9065fb248c4178fa9ec1d50dbc40f7903f"),
]


def read(folder, url, digest):
    data = (folder / url.split("/")[-1]).read_bytes()
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError(f"Check the source or review changes to {url}")
    return zipfile.ZipFile(io.BytesIO(data)) if url.endswith(".zip") else data


def decode(data, cutoff):
    raw = subprocess.check_output([
        "ffmpeg", "-loglevel", "error", "-i", "pipe:0", "-af", f"highpass=f={cutoff}",
        "-ar", str(RATE), "-ac", "1", "-f", "f32le", "pipe:1"
    ], input=data)
    wave = array.array("f", raw)
    if sys.byteorder != "little":
        wave.byteswap()
    return wave


def overlap(a, b, seconds):
    count = round(seconds * RATE)
    for i in range(count):
        theta = math.pi * .5 * i / (count - 1)
        a[i-count] = a[i-count] * math.cos(theta) + b[i] * math.sin(theta)
    return a + b[count:]


def ice_sound(land, pitch):
    """Model the glass landing on wood, then the cubes hitting its wall."""
    wave = array.array("f", [0.]) * round(.26 * RATE)
    rng = random.Random(321)

    def tone(ms, hz, volume, tail, noise=0):
        start = round(ms * RATE / 1000)
        for i in range(start, len(wave)):
            t = (i - start) / RATE
            strike = noise * math.exp(-520*t) * rng.uniform(-1, 1)
            ring = math.sin(math.tau * hz * t) * math.exp(-t/tail)
            wave[i] += volume * min(1, t/.00046) * (ring + strike)

    if land:
        tone(0, 261, .304, .021, .33)
        tone(0, 533, .17, .009, .13)
        tone(1, 1183*pitch, .16, .019)

    # The liquid damps a full glass. Exposed ice in the emptier one
    # excites a higher, longer ring with a small third bounce.
    def impact(ms, tune, gain):
        tone(ms, 1690*tune*pitch, .29*gain, .023*pitch, .49)
        tone(ms, 2925*tune, .245*gain, .009, .27)
        tone(ms+1, 4663*tune*pitch, .17*gain, .006)
        tone(ms+2, 843*tune, .132*gain, .014)

    if land:
        impact(13, 1.009, .77)
        impact(38, .972, .47)
        if pitch > 1:
            impact(101, 1.043, .27)
    else:
        impact(0, .93, .57)
        impact(26, 1.065, .29)
        impact(97, .952, .24)
    return wave


def render(folder):
    pages, pencil, wine, keyboard, saucer, cup = (read(folder, *source) for source in SOURCES)
    pcm, regions = array.array("h"), {}

    def add(name, wave, fade=.012, attack=.006):
        # Even out the sustained strokes while preserving little transients.
        rms = math.sqrt(sum(s*s for s in wave) / len(wave))
        level = min(.095 / rms, .87 / max(map(abs, wave)))
        regions[name] = [round(len(pcm)/RATE, 6), round(len(wave)/RATE, 6)]
        for i, s in enumerate(wave):
            gain = min(1, i / (attack * RATE), (len(wave)-1-i) / (fade * RATE))
            pcm.append(round(32767 * level * s * gain))
        pcm.extend([0] * (RATE // 20))

    for n, which in enumerate([1, 5, 6, 10]):
        add(f"turn.{n}", decode(pages.read(f"BookFlip{which}.wav"), 135))
    writing = decode(pencil.read("flac/pencil_write.flac"), 210)
    for n, (start, end) in enumerate([(.294, .996), (.018, .439), (.676, .995)]):
        add(f"note.{n}", writing[round(start*RATE):round(end*RATE)], .027)

    # Keep the initial splash and final drops of each take. Crossfade
    # the middle of the two pours to the time of the animated stream.
    bottle = decode(wine, 104)
    for n, (a, b) in enumerate([(2.985, 7.265), (9.234, 12.876)]):
        start, end = round(a*RATE), round(b*RATE)
        flowing = overlap(bottle[start:start+round(.856*RATE)], bottle[end-round(.873*RATE):end], .074)
        add(f"pour.{n}", flowing, .07)
    # Each take contains one press and release, shorter than the
    # fastest pair of letters on the animated keyboard.
    keys = decode(keyboard, 125)
    for n, at in enumerate([43.827, 45.321, 46.503, 47.826, 51.321, 52.647]):
        start = round(at*RATE)
        add(f"key.{n}", keys[start:start+round(.138*RATE)])
    add("space", keys[round(16.758*RATE):round(16.916*RATE)])
    add("saucer", decode(saucer, 185)[round(.119*RATE):round(.518*RATE)])
    add("cup", decode(cup, 95)[round(.174*RATE):round(.456*RATE)])
    add("ice.lift", ice_sound(False, .925), attack=.0005)
    add("ice.full", ice_sound(True, .85), attack=.0005)
    add("ice.last", ice_sound(True, 1.17), attack=.0005)

    if sys.byteorder != "little":
        pcm.byteswap()
    # Give ffmpeg a seekable output so the FLAC header carries an
    # exact frame count even on browsers that require a duration.
    with tempfile.TemporaryDirectory() as folder:
        out = Path(folder) / "rooms.flac"
        subprocess.run([
            "ffmpeg", "-loglevel", "error", "-f", "s16le", "-ac", "1", "-ar", str(RATE),
            "-i", "pipe:0", "-fflags", "+bitexact", "-compression_level", "10", str(out)
        ], input=pcm.tobytes(), check=True)
        sound = out.read_bytes()
    return {"rooms.json": (json.dumps(regions, sort_keys=True) + "\n").encode(), "rooms.flac": sound}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    for filename, contents in render(args.folder).items():
        path = TARGET / filename
        if args.check:
            if path.read_bytes() != contents:
                raise SystemExit(filename + " differs")
        else:
            path.write_bytes(contents)
        print(filename, len(contents), "bytes")
