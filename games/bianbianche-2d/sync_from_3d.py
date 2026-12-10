"""Copy the shared blocks from the 3D game into the 2D game: the 100 levels (/*LEVELS-START*/../*LEVELS-END*/)
and the recorded audio (/*AUDIO-START*/../*AUDIO-END*/). Run after any level or audio change in games/bianbianche.
Usage (from games/bianbianche-2d): python3 sync_from_3d.py [../bianbianche/index.html] [index.html]"""
import re
import sys

src = sys.argv[1] if len(sys.argv) > 1 else '../bianbianche/index.html'
dst = sys.argv[2] if len(sys.argv) > 2 else 'index.html'
a, b = open(src, encoding='utf-8').read(), open(dst, encoding='utf-8').read()
for name in ('LEVELS', 'AUDIO'):
    pat = r'/\*%s-START\*/.*?/\*%s-END\*/' % (name, name)
    m = re.search(pat, a, flags=re.S)
    assert m, name + ' block missing in ' + src
    assert len(re.findall(pat, b, flags=re.S)) == 1, name + ' block must appear once in ' + dst
    b = re.sub(pat, lambda _: m.group(0), b, flags=re.S)
open(dst, 'w', encoding='utf-8').write(b)
print('synced levels and audio;', dst, round(len(b.encode()) / 1e6, 2), 'MB')
