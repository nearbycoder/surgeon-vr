"""Records the scrub nurse and the patients. Optional: game builds use the checked-in reels.

    pip install piper-tts  # 1.9 or newer
    node tools/voice.mjs | python tools/voice.py en_US-ljspeech-high.onnx

The voice model was trained on LJ Speech, which is in the public domain. ffmpeg
then puts the nurse inside a small metal box, and the patients under a mask.
"""
import array
import json
import pathlib
import subprocess
import sys

from piper_tts import PiperVoice, SynthesisConfig

script = json.load(sys.stdin)
voice = PiperVoice.load(sys.argv[1])
rate = voice.config.sample_rate
out = pathlib.Path('web/audio')

BOX = ('highpass=f=240,lowpass=f=6200,aecho=0.9:0.55:9|17:0.42|0.22,tremolo=f=52:d=0.16,'
       'acompressor=threshold=-20dB:ratio=4:makeup=3,loudnorm=I=-17:TP=-2')


def deeper(by):
    # Slowing the tape lowers the throat along with the note. atempo then gives the time back.
    return f'asetrate={int(rate * by)},aresample={rate},atempo={min(1.0, 1.0 / by * 0.92):.3f}'


# speaking rate, then what it is said through
BODIES = {
    'human': (1.0, deeper(0.78) + ',lowpass=f=4200'),
    'zombie': (1.35, f'asetrate={int(rate * 0.68)},aresample={rate},atempo=1.10,acrusher=bits=9:mix=0.2,lowpass=f=4200,vibrato=f=5:d=0.25'),
    'alien': (1.05, f'asetrate={int(rate * 1.22)},aresample={rate},atempo=0.86,'
              "aeval='val(0)*(0.42+0.58*sin(2*PI*118*t))',aecho=0.9:0.7:23|41:0.4|0.25"),
    'robot': (1.1, f'asetrate={int(rate * 0.88)},aresample={rate},atempo=1.04,'
              'aecho=1:0.8:6|12|18:0.75|0.6|0.45,acrusher=bits=6:mix=0.45,highpass=f=180,lowpass=f=4600'),
    'beast': (1.05, f'asetrate={int(rate * 0.61)},aresample={rate},atempo=1.28,acrusher=bits=8:mix=0.3,'
              'equalizer=f=140:t=q:w=1:g=7,lowpass=f=3400'),
    'wraith': (1.25, 'aphaser=speed=0.5:decay=0.4,chorus=0.8:0.8:45:0.26:0.25:2,'
               'aecho=0.9:0.8:130|270:0.26|0.14,highpass=f=300'),
}


def speak(key, text, length):
    pcm = array.array('h')
    take = SynthesisConfig(length_scale=length, noise_scale=0.45, noise_w_scale=0.5)
    for chunk in voice.synthesize(text.replace('’', "'"), syn_config=take):
        pcm.frombytes(chunk.audio_int16_bytes)
        pcm.extend([0] * int(rate * 0.16))
    quiet = 260
    while pcm and abs(pcm[0]) < quiet: pcm.pop(0)
    while pcm and abs(pcm[-1]) < quiet: pcm.pop()
    assert len(pcm) > rate * 0.15, key
    return pcm


def ffmpeg(pcm, *args):
    raw = ['-f', 's16le', '-ar', str(rate), '-ac', '1']
    return subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *raw, '-i', '-', *args], input=pcm.tobytes(),
        stdout=subprocess.PIPE, check=True).stdout


def reel(name, lines, bitrate, finish, effect=None, note=''):
    tape = array.array('h')
    manifest = {}
    for key, text in lines.items():
        length, through = effect(key) if effect else (1.02, None)
        pcm = speak(key, text, length)
        if through:
            pcm.extend([0] * int(rate * (0.7 if key.startswith('wraith') else 0.12)))
            level = ',loudnorm=I=-18:TP=-2,aresample=' + str(rate)
            pcm = array.array('h', ffmpeg(pcm, '-af', through + level, '-f', 's16le', '-ac', '1', '-'))
        manifest[key] = [round(len(tape) / rate, 3), round(len(pcm) / rate + 0.12, 3)]
        tape.extend(pcm)
        tape.extend([0] * int(rate * 0.35))
    ffmpeg(tape, *(['-af', finish] if finish else []), '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', bitrate, str(out / (name + '.mp3')))
    rows = ',\n'.join(f'  {json.dumps(k)}: {v}' for k, v in manifest.items())
    (out / (name + '.js')).write_text(f'// Seconds into the {note} reel, then duration. Made by tools/voice.py.\nexport const {name} = {{\n' + rows + '\n}\n')
    print(name, len(manifest), 'lines,', round(len(tape) / rate), 'seconds')


which = sys.argv[2:] or ['nurse', 'patients']
if 'nurse' in which: reel('nurse', script['nurse'], '48k', BOX, note='nurse')
if 'patients' in which: reel('patients', script['patients'], '40k', '', effect=lambda key: BODIES[key.split('.')[0]], note='patient')
