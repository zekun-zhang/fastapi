# 变变车 audio

Recorded voice lines and sound effects, embedded into `../index.html` as base64 (the page stays a single file).

- `voice/`: every spoken line (vehicle names, hints, praise, finish, bedtime, and the 100 level intros), made with
  [edge-tts](https://pypi.org/project/edge-tts/) (Microsoft Edge online voice `zh-CN-XiaoxiaoNeural`, rate -10%; needs `speech.platform.bing.com`),
  trimmed and loudness-normalised with ffmpeg. `voice/lines.json` maps each file to its text.
- `sfx/`: pop, whoosh-short, sparkle and chime from the sound effects bundled with HyperFrames (Apache-2.0); the car sounds
  (horn, bicycle bell, splash, mud, and engine loops for the racing car, big-wheel truck, monster truck, boat and plane) are
  recordings from OpenGameArt, CC0 only, listed with page, author and license in `sfx/CREDITS.md`.
  `process_sfx.py` turns the downloads into these files (gentle loudness, mono MP3; engine loops are crossfaded and padded
  with 0.1 s of wrap-around on each side so the game loops `[0.1, 0.1 + period]` without a click).

Regenerate after changing a line or a level name:

```bash
python3 -m venv venv && ./venv/bin/pip install edge-tts          # venv is gitignored
export EDGE_TTS=$PWD/venv/bin/edge-tts SSL_CERT_FILE=/root/.ccr/ca-bundle.crt   # CA bundle only inside the Claude sandbox proxy
node gen_voice.js ../index.html voice           # only makes missing files; FORCE=1 remakes all, or delete a file to redo it
python3 embed_audio.py ../index.html .
```

The same `EDGE_TTS=... node gen_voice.js ../index.html voice` works in `games/xiaoxiao-gongdi/audio/`. `gen_voice.js` passes
`HTTPS_PROXY` to edge-tts (its aiohttp client ignores the proxy otherwise) and retries a failed line three times.
`VOICE_ENGINE=kokoro HYPERFRAMES_PYTHON=<venv python with kokoro-onnx>` brings back the old Kokoro `zf_xiaobei` voice.

```bash
# (Kokoro path, not used any more)
python3 -m venv venv && ./venv/bin/pip install kokoro-onnx soundfile
```

Car sounds: download the files in `sfx/CREDITS.md` (each into its own folder, see the top of `process_sfx.py`), then
`python3 -I process_sfx.py <download dir> sfx && python3 embed_audio.py ../index.html .`. If you change a loop's length,
update its `period` in `ENGINE` in `../index.html`.

The game never uses the browser's built-in speech voice: a line with no clip stays silent (and logs a console warning), so regenerate after any text change.
