"""Records the scrub nurse. Optional: game builds use the checked-in reel.

    pip install piper-tts  # 1.9 or newer
    node tools/voice.mjs | python tools/voice.py en_US-ljspeech-high.onnx

The voice model was trained on LJ Speech, which is in the public domain. ffmpeg
then puts her inside a small metal box.
"""
import array
import json
import pathlib
import subprocess
import sys

from piper_tts import PiperVoice, SynthesisConfig

lines = json.load(sys.stdin)
voice = PiperVoice.load(sys.argv[1])
rate = voice.config.sample_rate
take = SynthesisConfig(length_scale=1.02, noise_scale=0.45, noise_w_scale=0.5)
reel = array.array('h')
manifest = {}
for key, text in lines.items():
    pcm = array.array('h')
    for chunk in voice.synthesize(text.replace('’', "'"), syn_config=take):
        pcm.frombytes(chunk.audio_int16_bytes)
        pcm.extend([0] * int(rate * 0.16))
    quiet = 260
    while pcm and abs(pcm[0]) < quiet: pcm.pop(0)
    while pcm and abs(pcm[-1]) < quiet: pcm.pop()
    assert len(pcm) > rate * 0.3, key
    manifest[key] = [round(len(reel) / rate, 3), round(len(pcm) / rate + 0.12, 3)]
    reel.extend(pcm)
    reel.extend([0] * int(rate * 0.35))
box = ','.join([
    'highpass=f=240', 'lowpass=f=6200', 'aecho=0.9:0.55:9|17:0.42|0.22',
    'tremolo=f=52:d=0.16', 'acompressor=threshold=-20dB:ratio=4:makeup=3', 'loudnorm=I=-17:TP=-2',
])
out = pathlib.Path('web/audio')
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(rate), '-ac', '1', '-i', '-',
    '-af', box, '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '48k', str(out / 'nurse.mp3')], input=reel.tobytes(), check=True)
rows = ',\n'.join(f'  {json.dumps(k)}: {v}' for k, v in manifest.items())
(out / 'nurse.js').write_text('// Seconds into the nurse reel, then duration. Made by tools/voice.py.\nexport const nurse = {\n' + rows + '\n}\n')
print(len(manifest), 'lines,', round(len(reel) / rate), 'seconds')
