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
5. Finish the English `af_heart` clips (job was stopped partway). (Done 2026-12-10: real CC0 car sounds; natural Chinese voice via edge-tts.)
6. Correct offline message instead of "can't show 3D"; bundle or fall back for three.js.
7. Later: picture-based level picker, free paint shop for the car, finish screen that explains what worked.
8. A child who stays on the bike, truck or monster truck after its stretch now drives the road slowly, with no nudge back to the racing car. Watch whether that bothers the child; if so, a soft "换赛车跑得快！" hint on the road after a few seconds.
- Done 2026-12-11: each vehicle has its own speed (race 1.3 on road, plane 1.2, boat 0.85, truck 0.75, monster 0.7, bike 0.55 of the old cruising speed), friend car too; engine pitch follows speed; `tests/tspeed.js` and `tests/tsim.js` added.

## 变变车 2D

1. Real-device check (phone portrait/landscape, the child's tablet): vehicle size, button reach, thought-bubble readability, frame rate on an older tablet.
2. Fewer repeats of big decorations per level (some candy/meadow levels show several rainbows, lighthouses or balloons); cap each landmark kind at one per screen.
3. CC0 2D side-view sprites if a pack with all six vehicles turns up (Kenney's 2D car pack has no boat, plane or monster truck, so vectors are used for now).
4. Portrait phones show a lot of sky: consider a taller ground band or a bigger vehicle in portrait.
5. Bring the 2D thought bubble (picture of the needed vehicle) to the 3D game (= 变变车 item 2).
6. Port the 3D "help when stuck" escalation (item 1) once it exists, so both versions behave the same.
- Done 2026-12-11: slower driving (parent: "速度慢一点 太快了"): base speed 15 → 9 units/s. Parent setting 车速 很慢/慢/中/快 (×0.6/1/1.3/1.67, default 慢; "可以调速吗 我自己调"). Each vehicle has its own speed ("比如自行车的速度很慢"): racing car on road 1.3, plane 1.2, boat 0.85, big-wheel truck 0.75, monster truck 0.7, bike 0.55. `tests/tspeed.js` guards it. Needs a real-device feel check.
- Ask the user whether the 3D game should get the same slower speed, 车速 setting and per-vehicle speeds (it still has 15 units/s and only the racing car's ×1.25).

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
