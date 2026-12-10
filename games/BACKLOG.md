# Games backlog

New requests that arrive mid-task, known gaps, and the "next 3" from each report go here. Top of each list = next up.

## Blocked (needs the user)

- ~~Allow hosts~~ Resolved 2026-12-10: the Default environment is unrestricted. `opengameart.org`, `huggingface.co`, `speech.platform.bing.com` are reachable. `kenney.nl` returns 403 from its own server (blocks scripted requests, not the proxy); get Kenney packs from itch.io or OpenGameArt instead.
- Real-device check on the child's tablet: drag feel, voice timing, multi-finger use.

## 变变车

1. Help when stuck: hint repeats, the right button grows at ~15 s, the right vehicle switches in by itself at ~25 s.
2. Picture sign before each obstacle showing the needed vehicle, so it works with sound off.
3. Tap your own vehicle to hop and honk; tap the buddy car to make it hop.
4. Difficulty follows the child: shorter next level after long stuck time, longer after an easy run.
5. Real CC0 car sounds from OpenGameArt (blocked: host).
6. Kenney 3D vehicles and scenery instead of box-built models (blocked: host).
7. Natural Chinese voice (blocked: host); finish the English `af_heart` clips (job was stopped partway).
8. Correct offline message instead of "can't show 3D"; bundle or fall back for three.js.
9. Later: picture-based level picker, free paint shop for the car, finish screen that explains what worked.

## 小小工地

1. Embed the recorded voice clips and remove the browser machine voice (clips already generated in `audio/voice/`).
2. Review issues still open: a stale timer can close the "new car" popup early; the "清空" confirmation text resets by itself.
3. Roadmap P1 items and the 6 "next version" items in the roadmap doc (multi-finger drag, two windows overwriting progress, …).
4. Build 修小桥 and 清理工地, or hide the cards.
5. Wire in the reviewed EN/JA/ES strings from `i18n/strings.json`.

## Both games / project

- Run the game tests in GitHub Actions on every push.
- Weekly scheduled audit of repo files, settings and games against official guidance; monthly research refresh.
- Add to home screen / offline (web app manifest), shared parent settings, reduced-motion support.
- Consider moving the games to their own repository.
