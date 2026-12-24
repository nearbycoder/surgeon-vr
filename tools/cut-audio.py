"""Optional editing recipe for alternate studio takes. No synthesis.
Game builds use the checked-in final edits and never run this utility.
Input is 48 kHz stereo signed 16-bit WAV. The short fades avoid clicks.
"""
import array
import json
import math
import pathlib
import subprocess
import sys
import wave

src = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.local/audio')
out = pathlib.Path('web/audio')
out.mkdir(exist_ok=True, parents=True)
cuts = [
    ('tools', .29, 1.34), ('tools', 2.015, 2.44), ('tools', 4.026, 4.43),
    ('tools', 8.02, 8.83), ('tools', 10, 10.94), ('drill', 0, 1.12),
    ('suction2', .27, 2.99), ('tools', 14, 14.49), ('slime', 10.01, 10.59),
    ('charge2', .08, 1.41), ('ultrasound', .20, 1.10), ('tools', 20.03, 20.57),
    ('servo', 0, 1.64), ('laser', 0, .94), ('tools', 28.58, 29.78),
    ('slime', 4.08, 5.33), ('slime', .39, 1.17), ('slime', 16.04, 16.86),
    ('tools', 22, 22.46), ('alarms', 14, 14.85), ('alarms', 4, 4.52),
    ('alarms', 1.16, 1.275), ('tools', 30.49, 31.39), ('alarms', 4, 5.59),
    ('alarms', .04, 1.99), ('alarms', 10.018, 10.91), ('tools', 24, 25.91),
    ('alarms', 21.015, 23.53), ('tools', 4.42, 4.72), ('slime', 6, 6.69),
    ('heartbeat', .96, 1.72), ('tools', 26, 26.92), ('slime', 12, 13.91),
    ('slime', 18, 18.47), ('alarms', 12, 13.25), ('slime', 8.07, 9.45)
]
clock = 48000
bank = array.array('h')
manifest = []
for label, a, b in cuts:
    with wave.open(str(src / (label+'.wav'))) as w:
        assert (w.getnchannels(), w.getframerate(), w.getsampwidth()) == (2, clock, 2)
        w.setpos(round(a*clock))
        pcm = array.array('h', w.readframes(round((b-a)*clock)))
    mono = [(l+r)/2 for l,r in zip(pcm[::2],pcm[1::2])]
    maximum = max(abs(x) for x in mono)
    assert maximum > 50, (label,a,b)
    gain = min(28, 24600 / maximum)
    end = min(clock*.055,len(mono)*.16)
    manifest.append([round(len(bank)/clock,5),round(len(mono)/clock,5)])
    bank.extend(round(x*gain*min(1,i/160,(len(mono)-i-1)/end)) for i,x in enumerate(mono))
    bank.extend([0]*3840)

def encode(args, target, data=None):
    subprocess.run(['ffmpeg','-y','-loglevel','error',*args,'-map_metadata','-1',
                    '-c:a','libmp3lame','-q:a','3',str(out / target)],check=True,input=data)

encode(['-f','s16le','-ar','48000','-ac','1','-i','pipe:0'],'foley.mp3',bank.tobytes())
encode(['-i',str(src/'ward.wav'),'-af','volume=26dB,afade=t=in:d=0.25,afade=t=out:st=23.75:d=0.25'],'ward.mp3')
(out/'cues.js').write_text('// Seconds into the edited Foley reel, then duration.\nexport const cues = '+json.dumps(manifest)+'\n')
