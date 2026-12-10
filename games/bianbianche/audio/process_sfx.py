"""Turn the downloaded OpenGameArt CC0 files (sfx/CREDITS.md) into gentle mono MP3s for 变变车.
Usage: python3 -I process_sfx.py <download root> sfx      (needs ffmpeg and numpy), then python3 embed_audio.py ../index.html .
<download root> holds each OpenGameArt download in its own folder, zips unpacked into x/:
  carpack/x/ (car_sound_effects_pack.zip)  bikesounds/x/ (bicycle_sounds.zip)  splash40/x/ (water-splash-slime-sfx.zip)
  mud25/x/ (25-CC0-mud-sfx.zip)  racing/loop_0.wav  eng2/engine_sound.mp3  steam/steamboat_engine.wav  prop/propeller_cartoon_loop.wav
The loop periods printed at the end must match ENGINE in ../index.html.
One-shots: trim, band-limit, fade, loudness-normalise. Engine loops: crossfade into a seamless period P,
then pad with M seconds of wrap-around on each side so the game can loop [M, M+P] regardless of MP3 encoder delay."""
import json
import os
import subprocess
import sys
import tempfile

import numpy as np

DL, OUT = sys.argv[1], sys.argv[2]
SR = 32000
M = 0.1   # wrap-around margin on each side of a loop (seconds)
tmp = tempfile.mkdtemp()


def ff(*a):
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *a], check=True)


def decode(src, start=0.0, dur=None, af='anull'):
    """decode to mono float32 at SR"""
    a = ['-ss', str(start)] + (['-t', str(dur)] if dur else []) + ['-i', os.path.join(DL, src), '-ac', '1', '-ar', str(SR), '-af', af, '-f', 'f32le', '-']
    out = subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', *a], check=True, capture_output=True).stdout
    return np.frombuffer(out, dtype=np.float32).copy()


def loudness(x):
    p = os.path.join(tmp, 'm.wav'); write_wav(p, x)
    r = subprocess.run(['ffmpeg', '-hide_banner', '-i', p, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float([l for l in r.splitlines() if l.strip().startswith('I:')][-1].split()[1])


def write_wav(p, x):
    raw = os.path.join(tmp, 'r.f32'); x.astype(np.float32).tofile(raw)
    ff('-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', raw, p)


def norm(x, lufs, peak_db=-3.0):
    g = 10 ** ((lufs - loudness(x)) / 20)
    x = x * g
    pk = np.max(np.abs(x)); lim = 10 ** (peak_db / 20)
    if pk > lim: x = x * (lim / pk)          # never exceed the peak ceiling (quieter wins)
    return x


def mp3(name, x, kbps=64):
    p = os.path.join(tmp, name + '.wav'); write_wav(p, x)
    ff('-i', p, '-ac', '1', '-ar', str(SR), '-b:a', f'{kbps}k', os.path.join(OUT, name + '.mp3'))


def fades(x, fin=0.005, fout=0.08):
    n1, n2 = int(fin * SR), int(fout * SR)
    x[:n1] *= np.linspace(0, 1, n1); x[-n2:] *= np.linspace(1, 0, n2) ** 2
    return x


def trim_silence(x, thr_db=-45):
    thr = 10 ** (thr_db / 20) * np.max(np.abs(x))
    idx = np.where(np.abs(x) > thr)[0]
    return x[max(0, idx[0] - int(.005 * SR)): idx[-1] + int(.03 * SR)]


def oneshot(name, src, lufs, af='anull', start=0.0, dur=None, fout=0.08):
    x = trim_silence(decode(src, start, dur, af))
    x = fades(x, fout=fout)
    x = norm(x, lufs)
    mp3(name, x)
    return round(len(x) / SR, 3)


def loop(name, src, start, period, xf, lufs, af='anull'):
    P, F = int(period * SR), int(xf * SR)
    x = decode(src, start, period + xf + .05, af)[:P + F]
    assert len(x) == P + F, (name, len(x), P + F)
    t = np.linspace(0, np.pi / 2, F)
    c = x[:P].copy()
    c[:F] = x[:F] * np.sin(t) + x[P:P + F] * np.cos(t)   # equal-power: end of period flows into its start
    c = c - np.mean(c)
    c = norm(c, lufs, -6.0)
    m = int(M * SR)
    padded = np.concatenate([c[-m:], c, c[:m]])
    mp3(name, padded, 56)
    return round(P / SR, 6)


soft = 'highpass=f=70,lowpass=f=6000'
info = {'oneshot': {}, 'loop': {}}
info['oneshot']['horn'] = oneshot('horn', 'carpack/x/Car_Horn.ogg', -22, 'highpass=f=150,lowpass=f=3500,acompressor=threshold=-18dB:ratio=3')
info['oneshot']['bell'] = oneshot('bell', 'bikesounds/x/rotating_bicycle_bell-1.wav', -23, 'highpass=f=200,lowpass=f=7000', fout=0.25)
info['oneshot']['splash'] = oneshot('splash', 'splash40/x/splash_04.ogg', -22, soft, fout=0.2)
info['oneshot']['mud'] = oneshot('mud', 'mud25/x/mud_04.ogg', -22, 'highpass=f=60,lowpass=f=5000', fout=0.15)
info['loop']['engine-race'] = loop('engine-race', 'racing/loop_0.wav', 0.0, 0.76, 0.1, -26, 'highpass=f=40,lowpass=f=5000')
info['loop']['engine-truck'] = loop('engine-truck', 'carpack/x/Car_Engine_Loop.ogg', .3, 2.0, .4, -26, 'highpass=f=40,lowpass=f=5000')
info['loop']['engine-monster'] = loop('engine-monster', 'eng2/engine_sound.mp3', 10.0, 2.5, .5, -26, 'highpass=f=30,lowpass=f=4000')
info['loop']['engine-boat'] = loop('engine-boat', 'steam/steamboat_engine.wav', 1.0, 3.0, .5, -27, 'highpass=f=50,lowpass=f=5000')
info['loop']['engine-plane'] = loop('engine-plane', 'prop/propeller_cartoon_loop.wav', .1, 1.2, .3, -27, 'highpass=f=60,lowpass=f=6000')
print(json.dumps(info, indent=1))
