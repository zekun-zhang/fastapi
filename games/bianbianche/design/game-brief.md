# Game Brief: 变变车 (3D)

> Read from the game at commit 1fa8435 (`games/bianbianche/index.html`) and from the user's requests in `docs/decisions.md`, `games/CLAUDE.md` and chat, 2026-12-10. Format: Claude Code Game Studios one-page brief. Draft, not yet confirmed by the user.

## In your words
- 一个变化的车：车自己往前开，前面开不过去的地方停下来，孩子换对的车才能继续。*(earlier sessions, from decisions.md)*
- 换车不要太频繁。*(levels/SPEC.md: "the parent said switching should not be too frequent")*
- 下一关应该是默认的 然后自动倒计时 再玩一次应该是放在下面 *(2026-12-10)*
- 山还是不明显 应该是更明显 / 应该更高吧 *(2026-12-10)*
- 大按钮，不需要认字，没有广告和外链，中文语音提示，家长设置要长按 3 秒。*(games/CLAUDE.md)*

**Pitch:** 小车自己往前开，碰到河、窄桥、沙地、泥巴、高山就停下，3 岁孩子点一下对的车，它就变身开过去。

**Genre:** toddler cause-and-effect driving game (no steering).

**Controls:** tap one big vehicle button at the bottom (only the vehicles this level needs, plus 赛车). Nothing else is needed to play. Parent: long-press the gear 3 s.

**Question:** can a 3-year-old who can't read work out which vehicle each obstacle needs, from the picture and the voice, and enjoy doing it level after level?

**Hooks:** the vehicle changes into another vehicle on a tap; every obstacle has exactly one right vehicle; a buddy car drives alongside.

**Intent:** soft or no failure *(you said: the car just waits)*.

## Look and references
- Look: bright low-poly toy world, 8 themes (meadow, desert, snow, beach, forest, autumn, sunset, candy); obstacles big and readable: blue river, narrow plank bridge over a canyon, yellow sand, brown mud, a tall rock mountain with snow on top and peaks on both sides. *(inferred (strong))*
- View: 3D · Camera: chase camera behind and above the car; it pulls back and looks up before a mountain so the whole mountain shows. *(inferred (strong))*
- Rendering: three.js r128 from cdnjs. *(inferred (strong))*

## First minute
The level picker opens on 出发 (continue). The car drives along a gently curved road; at the first river it stops at the edge, the voice says 有小河！换小船！ and the 小船 button pulses. The child taps it, the car becomes a boat and crosses; at the far bank it stops again and the voice asks for 赛车. *(inferred (strong))*

## Challenge
Never a loss. The only "trouble" is the stop at an obstacle until the right tap. Later levels have more and longer stretches and more kinds of ground, mixed. *(inferred (strong))*

## Core loop
- Car drives → stops at an obstacle → voice + pulsing button → child taps → car changes and crosses.
- Reach the finish → end screen → 下一关 starts by itself after 5 s.

## Goal & fail state
- A level is complete when the car reaches the finish line. There is no fail state; a wrong vehicle just keeps waiting at the edge.

## Features
- [x] F1 The one rule: a vehicle that can't handle the next stretch stops at its edge until the child switches (`advance()`, `TERRAIN`).
- [x] F2 Six vehicles (赛车, 小船, 自行车, 大轮车, 飞机, 怪兽卡车); each level shows only the ones it needs plus 赛车 (`NEED`).
- [x] F3 Obstacles: river→boat, plank bridge→bike, sand→truck, mud→monster truck, mountain→plane; road→any wheeled vehicle.
- [x] F4 Voice hint in Chinese on every stop and every switch (recorded clips, never the machine voice); the needed button pulses.
- [x] F5 100 levels, 8 themes, each course seeded so a level always looks the same; roads only gently curved.
- [x] F6 End screen: 下一关 is the big default with a 5 s countdown that starts by itself; 再开一次 and 选关 small below; last level: 再开一次 big, no countdown.
- [x] F7 Mountains: tall, rock and snow, peaks on both sides, camera pulls back to show them.
- [x] F8 Parent settings behind a 3 s long-press: music, sound effects (on), engine sound (off), voice, buddy car, play-time limit with a rest screen unlocked by a 3 s long-press.
- [x] F9 Real CC0 car sounds (horn, bell, splash, mud, engine loops) and music.
- [ ] F10 Help when stuck: hint repeats, the right button grows at ~15 s, the right vehicle switches in by itself at ~25 s. *(backlog)*
- [ ] F11 Picture sign before each obstacle showing the needed vehicle, so it works with sound off. *(backlog)*

## Your systems
- terrain rule and vehicle switching · in the slice
- level data (100 levels) and seeded courses · in the slice
- voice, sound effects, music · in the slice
- parent settings and rest limit · in the slice
- help when stuck · later
- picture signs · later
- tap your vehicle to hop and honk · later
- difficulty that follows the child · later

## Keep
- 下一关 default with auto countdown; 再开一次 below *(you said)* · pins: `COUNTDOWN 5`
- Mountains clearly visible and tall *(you said)* · pins: `MTN_H 24`
- Switching not too frequent: generous road between obstacles *(you said)*

## Avoid
- Reading required to play; small buttons; ads or links out *(you said)*
- The browser's machine voice; Kokoro's Chinese voice (sounded strange) *(you said)*
- Steering or sharp curves *(you said)*

## Out of scope
- Any fail state or timer pressure.
- Accounts, online play, purchases.
- Kenney 3D models (dropped for now; the 2D version is the next direction).

## Build order
1. The game as it is now (all `[x]`).
2. F10 help when stuck.
3. F11 picture signs.
4. Upgrade three.js r128 → r186 (needed for current three.js skills and newer tooling), checked against screenshots before and after.

---
**Kill condition:** if the child doesn't connect obstacle and vehicle after several sessions even with help-when-stuck.

**Who it's for / what they feel:** a 3-year-old who can't read, on a phone or tablet with a parent nearby; feels "I made it go".

**Games you love / don't:** *(not given)*

## Read from the game
- Read: `index.html` lines 1-300 (markup, CSS), 294-330 (vehicles, terrain, settings), 1060-1170 (end screen, level picker, settings, rest). Not read line by line: the embedded audio and level blocks (data) and the three.js scene code beyond the mountain section.
- Tuning values: `FAST 15`, `EDGE 1.3`, `COUNTDOWN 5`, `MTN_H 24`, settings defaults `{music: true, fx: true, sound: false, voice: true, friend: true, limit: 0}`.
- Not known from code: how it feels, whether it's fun, how a real child uses it — only the parent can say.
