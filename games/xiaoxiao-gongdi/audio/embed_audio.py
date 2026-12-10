"""Embed the hyperframes voice clips into 小小工地 (index.html) and make say() play them instead of browser speech.
Usage: python3 embed_audio.py <game.html> <voice dir>   (re-runnable: replaces the VOICE block)"""
import base64
import json
import os
import re
import sys

game, vdir = sys.argv[1], sys.argv[2]
s = open(game).read()
lines = json.load(open(os.path.join(vdir, 'lines.json')))
# lines.json maps id -> Chinese text, or id -> {"zh", "en"}; the game asks for lines by their Chinese text
voice = {(t['zh'] if isinstance(t, dict) else t): base64.b64encode(open(os.path.join(vdir, i + '.mp3'), 'rb').read()).decode() for i, t in lines.items()}
block = ('/*VOICE-START*/\n  // Every spoken line, recorded with `hyperframes tts` (Kokoro-82M); sources in games/xiaoxiao-gongdi/audio/.\n'
         '  const VOICE_CLIPS = ' + json.dumps(voice, ensure_ascii=False) + ';\n  /*VOICE-END*/')


def rep(a, b):
    global s
    assert s.count(a) == 1, a[:70]
    s = s.replace(a, b)


if '/*VOICE-START*/' in s:
    s = re.sub(r'/\*VOICE-START\*/.*?/\*VOICE-END\*/', lambda m: block, s, flags=re.S)
else:
    rep("  /* ================= sound ================= */", "  /* ================= sound ================= */\n  " + block)
    rep("""    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'zh-CN'; u.rate = .9; u.pitch = 1.25;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    } catch (e) { /* no speech on this device */ }
  }""", """    if (Array.isArray(window.__said)) window.__said.push(text);   // test hook
    hush();
    const src = VOICE_CLIPS[text], c = audio();
    if (!src) { console.warn('no recorded clip for', text); return; }   // never the browser's machine voice
    if (!c) return;
    const me = (voiceNow = { node: null });
    const go = (buf) => { if (voiceNow !== me) return; const n = c.createBufferSource(); n.buffer = buf; n.connect(c.destination); n.start(); me.node = n; };
    if (voiceBuf[text]) go(voiceBuf[text]);
    else {
      const bin = atob(src), u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      c.decodeAudioData(u8.buffer, (buf) => { voiceBuf[text] = buf; go(buf); }, () => {});
    }
  }
  const voiceBuf = {};
  let voiceNow = null;""")
    rep("  const hush = () => { try { speechSynthesis.cancel(); } catch (e) {} };",
        "  function hush() { const v = voiceNow; voiceNow = null; if (v && v.node) try { v.node.stop(); } catch (e) {} }")
open(game, 'w').write(s)
print('embedded', len(voice), 'voice clips; page', round(len(s) / 1e6, 2), 'MB; browser speech left:', s.count('speechSynthesis'))
