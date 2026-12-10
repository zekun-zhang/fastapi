# 小小工地 (xiaoxiao-gongdi)

Construction game in one file, `index.html`, in SVG + vanilla JS. Levels: 修马路 and 盖房子 (修小桥 and 清理工地 are still "建设中"), plus a garage and parent settings.

## How it works

- Every animation and timer belongs to the current round through an `epoch` counter, so leaving or restarting a level silently cancels the old round. New animations must use the `tween` / `wait` / `later` helpers, never raw `setTimeout` or `requestAnimationFrame`.
- Dragging walls and roofs snaps within `SNAP = 160` SVG units; three misses, or five taps, make the crane help. Small screens switch to tap mode automatically.
- Progress and settings are saved in `localStorage`.
- `i18n/strings.json` holds reviewed EN/JA/ES strings that aren't wired in yet.

## Commands

```bash
cd games/xiaoxiao-gongdi/tests
node t.js     # main regression suite, prints PASS/FAIL per check
node t6.js    # a quick single check
```

`h61/` and `h81/` hold repro scripts from QA rounds.

## Gotchas

- The page still uses the browser's machine voice; the recorded clips in `audio/voice/` (edge-tts XiaoxiaoNeural since 2026-12-10, made with `EDGE_TTS=<path> node gen_voice.js ../index.html voice` from `audio/`) aren't embedded yet. Embedding them with `audio/embed_audio.py` is pending. The machine-voice hook only blocks adding new `speechSynthesis` uses, so this file can still be edited.
- Open roadmap items live in the roadmap doc linked from `games/README.md`.
