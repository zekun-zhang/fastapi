"""Embed the hyperframes voice clips and sound effects into bianbianche.html and switch say()/effects to them.
Usage: python3 embed_audio.py <game.html> <audio dir> [voice | voice-en]   (re-runnable: replaces the AUDIO block)"""
import base64
import json
import os
import re
import sys

game, adir = sys.argv[1], sys.argv[2]
vname = sys.argv[3] if len(sys.argv) > 3 else 'voice'          # 'voice-en' for the English recordings
s = open(game).read()
lines = json.load(open(os.path.join(adir, vname, 'lines.json')))
b64 = lambda p: base64.b64encode(open(p, 'rb').read()).decode()
# lines.json maps id -> Chinese text, or id -> {"zh", "en"}; the game asks for lines by their Chinese text
voice = {(t['zh'] if isinstance(t, dict) else t): b64(os.path.join(adir, vname, i + '.mp3')) for i, t in lines.items()}
sfx = {n[:-4]: b64(os.path.join(adir, 'sfx', n)) for n in sorted(os.listdir(os.path.join(adir, 'sfx'))) if n.endswith('.mp3')}
block = ('/*AUDIO-START*/\n  // Voice lines made with `hyperframes tts` (Kokoro-82M, voice zf_xiaobei); sound effects bundled with hyperframes\n'
         '  // (Apache-2.0) and car sounds from OpenGameArt (CC0, audio/sfx/CREDITS.md); sources in games/bianbianche/audio/. MP3, base64.\n'
         '  const VOICE_CLIPS = ' + json.dumps(voice, ensure_ascii=False) + ';\n'
         '  const SFX_CLIPS = ' + json.dumps(sfx) + ';\n  /*AUDIO-END*/')


def rep(a, b):
    global s
    assert s.count(a) == 1, a[:70]
    s = s.replace(a, b)


if '/*AUDIO-START*/' in s:
    s = re.sub(r'/\*AUDIO-START\*/.*?/\*AUDIO-END\*/', lambda m: block, s, flags=re.S)
else:
    rep("  /* ================= sound & voice ================= */", "  /* ================= sound & voice ================= */\n  " + block)
    rep("let settings = { music: true, sound: false, voice: true,", "let settings = { music: true, fx: true, sound: false, voice: true,")
    # decode clips once, play through Web Audio
    rep("  const poof = () =>", """  const clipBuf = {};
  function clip(name, src, vol = 1) {
    const c = audio(); if (!c || !src) return null;
    const ctl = { stop() { this.dead = true; if (this.node) try { this.node.stop(); } catch (e) {} } };
    const go = (buf) => { if (ctl.dead) return; const n = c.createBufferSource(), g = c.createGain(); n.buffer = buf; g.gain.value = vol; n.connect(g).connect(c.destination); n.start(); ctl.node = n; };
    if (clipBuf[name]) go(clipBuf[name]);
    else {
      const bin = atob(src), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      c.decodeAudioData(u8.buffer, (buf) => { clipBuf[name] = buf; go(buf); }, () => {});
    }
    return ctl;
  }
  const fx = (name, vol = .7) => { if (settings.fx) clip('sfx:' + name, SFX_CLIPS[name], vol); };
  const poof = () =>""")
    rep("""  function say(text) {
    if (!settings.voice) return;
    if (text !== lastHint.t) lastHint.at = 0;
    try {""", """  let voiceNow = null;
  function say(text) {
    if (!settings.voice) return;
    if (text !== lastHint.t) lastHint.at = 0;
    if (Array.isArray(window.__said)) window.__said.push(text);              // test hook
    if (VOICE_CLIPS[text] && audio()) { if (voiceNow) voiceNow.stop(); voiceNow = clip('v:' + text, VOICE_CLIPS[text], 1); return; }   // recorded voice
    try {""")
    # real sound effects at the key moments
    rep("    if (v === st.me.veh) { honk(); return; }\n    st.me.veh = v; st.me.morph = 1; poof();",
        "    if (v === st.me.veh) { honk(); fx('click-soft', .6); return; }\n    st.me.veh = v; st.me.morph = 1; poof(); fx('pop'); fx('whoosh-short', .5);")
    rep("st.phase = 'done'; engineStop(); cheer();", "st.phase = 'done'; engineStop(); cheer(); fx('chime', .8);")
    rep("Math.random() < .6) say(['好快呀！', '对啦！', '真棒！'][Math.floor(Math.random() * 3)]);",
        "Math.random() < .6) { fx('sparkle', .45); say(['好快呀！', '对啦！', '真棒！'][Math.floor(Math.random() * 3)]); }")
    # settings switch
    rep('<div class="row"><span>音效<small>发动机、喇叭、水花等合成音效</small></span>',
        '<div class="row"><span>换车音效<small>换车“啵”的一声、到终点的铃声</small></span><button class="sw" type="button" role="switch" data-set="fx" id="set-fx" aria-label="换车音效"></button></div>\n    '
        '<div class="row"><span>合成音效<small>发动机、喇叭、水花等电子音</small></span>')
    rep("['music', 'sound', 'voice', 'friend'].forEach((k) => $('#set-' + k)", "['music', 'fx', 'sound', 'voice', 'friend'].forEach((k) => $('#set-' + k)")
open(game, 'w').write(s)
print('embedded', len(voice), 'voice clips,', len(sfx), 'sfx; page', round(len(s) / 1e6, 2), 'MB')
