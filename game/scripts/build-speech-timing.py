"""Build the mouth timings shipped with the game. Requires ffmpeg, onnx and pocketsphinx."""
import argparse
import json
import re
import subprocess
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

AUDIO = Path(__file__).resolve().parents[1] / "dist" / "assets" / "audio"
VOICES = AUDIO / "voices"

# Visible articulations used by speech-motion.js. Diphthongs have two targets.
PHONES = {
    "SIL": "-", "SPN": "-", "AA": "A", "AE": "A", "AH": "a", "AO": "O",
    "AW": "AU", "AY": "AI", "EH": "E", "ER": "R", "EY": "EI", "IH": "i",
    "IY": "I", "OW": "OU", "OY": "OI", "UH": "o", "UW": "U", "W": "U",
    "B": "M", "P": "M", "M": "M", "F": "F", "V": "F", "TH": "T", "DH": "T",
    "SH": "S", "ZH": "S", "CH": "S", "JH": "S", "R": "R", "S": "s", "Z": "s",
    "L": "L", "N": "L", "D": "L", "T": "L", "K": "k", "G": "k", "NG": "k",
    "Y": "I", "HH": "h",
}


def expose_durations():
    import onnx
    from onnx import TensorProto, helper
    path = VOICES / "libritts-r.onnx"
    model = onnx.load(path)
    if any(value.name == "phoneme_durations" for value in model.graph.output):
        return
    durations = "/Ceil_output_0"  # VITS length regulator, before expansion into acoustic frames
    assert any(node.op_type == "Ceil" and durations in node.output for node in model.graph.node)
    model.graph.node.append(helper.make_node("Identity", [durations], ["phoneme_durations"]))
    model.graph.output.append(helper.make_tensor_value_info("phoneme_durations", TensorProto.FLOAT, ["batch", 1, "tokens"]))
    onnx.checker.check_model(model)
    onnx.save(model, path)


def align_bank(job):
    import numpy as np
    from pocketsphinx import Decoder
    audio, regions, lines = job
    samples = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(audio), "-f", "s16le", "-ac", "1", "-ar", "16000", "-"])
    decoder = Decoder(samprate=16000, loglevel="FATAL")
    continuous = Decoder(samprate=16000, loglevel="FATAL", fsgusefiller=False)
    result = {}
    for clip, (offset, duration) in regions.items():
        line, _ = clip.removeprefix("line").split("-")
        words = re.findall(r"[a-z]+(?:'[a-z]+)*", lines[int(line)].lower().replace("’", "'"))
        raw = samples[2 * round(offset * 16000):2 * round((offset + duration) * 16000)]
        # Give the aligner room for its initial and final silence states. Some
        # very fast takes need finer temporal resolution than its 10 ms frames.
        pauses = []
        for attempt, stretch in enumerate((1, 1, 1.3, 1.7)):
            active = continuous if attempt else decoder
            wave = np.frombuffer(raw, dtype="<i2")
            if stretch != 1:
                wave = np.interp(np.arange(round(len(wave)*stretch))/stretch, np.arange(len(wave)), wave).astype("<i2")
            padded = bytes(3200) + wave.tobytes() + bytes(3200)
            try:
                active.set_align_text(" ".join(words))
                for stage in range(2):
                    if stage:
                        active.set_alignment()
                    active.start_utt()
                    active.process_raw(padded, False, True)
                    active.end_utt()
                    if not attempt and not stage:
                        pauses = [(s.start_frame*10-100, (s.end_frame+1)*10-100) for s in active.seg()
                                  if s.word == "<sil>" and s.end_frame-s.start_frame >= 5]
                break
            except RuntimeError as error:
                if attempt:
                    continuous = Decoder(samprate=16000, loglevel="FATAL", fsgusefiller=False)
                else:
                    decoder = Decoder(samprate=16000, loglevel="FATAL")
                if stretch == 1.7:
                    raise ValueError(f"Could not align {clip}: {words}") from error
        cues = []
        limit = round(duration * 1000)

        def append(end, shape):
            end = min(limit, end)
            if end <= (cues[-2] if cues else 0):
                return
            if cues and cues[-1] == shape:
                cues[-2] = end
            else:
                cues.extend((end, shape))

        for word in active.get_alignment():
            for phone in word:
                start = round((phone.start * 10 - 100) / stretch)
                end = round(((phone.start + phone.duration) * 10 - 100) / stretch)
                append(start, "-")
                shape = PHONES[phone.name]
                if len(shape) == 2:
                    append(round(start * .42 + end * .58), shape[0])
                append(end, shape[-1])
        if not any(code != "-" for code in cues[1::2]):
            raise ValueError(f"No phones aligned for {clip}")
        append(limit, "-")
        if attempt and pauses:
            # A continuous second pass can resolve a short phone next to a
            # filler. Restore the silences identified in the first word pass.
            original, cues = cues, []
            start = 0
            for end, shape in zip(original[::2], original[1::2]):
                for a, b in pauses:
                    if b > start and a < end:
                        append(max(start, a), shape)
                        append(min(end, b), "-")
                append(end, shape)
                start = end
        result[clip] = cues
    return result


def align_recordings():
    script = "import {dialogue} from './voice-lines.js'; console.log(JSON.stringify(dialogue))"
    lines = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", script], cwd=AUDIO.parents[1]))
    banks = [(AUDIO / "world.flac", AUDIO / "regions.json")]
    banks.extend((p, p.with_suffix(".json")) for p in sorted(VOICES.glob("*.flac")))
    banks.extend((p, p.with_suffix(".json")) for p in sorted((VOICES / "hello").glob("*.mp3")))
    jobs = [(audio, {k: v for k, v in json.loads(regions.read_text()).items() if re.fullmatch(r"line\d+-\d+", k)}, lines)
            for audio, regions in banks]
    cues = {}
    with ProcessPoolExecutor(max_workers=4) as pool:
        for bank in pool.map(align_bank, jobs):
            cues.update(bank)
    (VOICES / "recorded-mouth.json").write_text("{\n" + ",\n".join(
        json.dumps(k) + ":" + json.dumps(v, separators=(",", ":")) for k, v in cues.items()) + "\n}\n")
    print(f"Aligned {len(cues)} recordings")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model-only", action="store_true")
    args = parser.parse_args()
    expose_durations()
    if not args.model_only:
        align_recordings()
