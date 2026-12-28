"""Downloads the CC0 recordings used by build.py: `python scripts/audio/fetch.py <sample folder>`.

Every source is CC0 1.0. Sources and authors are listed in CREDITS.md.
"""
import concurrent.futures as cf
import json
import os
import sys
import urllib.parse
import urllib.request

OUT = sys.argv[1]
RAW = 'https://raw.githubusercontent.com/'
TREE = 'https://api.github.com/repos/{}/git/trees/HEAD?recursive=1'
PI = """tabla_ghe1 tabla_ghe2 tabla_ghe4 tabla_ghe8 tabla_ke2 tabla_na tabla_na_s tabla_te1 tabla_te2 tabla_tas3 tabla_tun3
drum_heavy_kick drum_tom_lo_hard drum_cymbal_closed drum_cymbal_pedal drum_splash_soft""".split()
LAVENDER = {'40-cc0-water': 'water', 'Organic Wooshes': 'woosh', 'Slide Whistle': 'slide', 'Bottle Plops': 'plop', 'kenney_impactsounds': 'impact'}
VSCO = [
    ('Oboe/Vib/', '_v3_', 'oboe'), ('Clarinet/stac/', '_v3_rr1', 'clar'), ('Trumpet/stac/', '_v3_rr1', 'trumpet'),
    ('Tuba/stac/', '_v2_rr1', 'tuba'), ('Bassoon/stac/', '_v2_rr1', 'bassoon'), ('Percussion/Glock/', '', 'glock'),
    ('Percussion/Xylo/', '', 'xylo'), ('Percussion/Marimba/', '', 'marimba'), ('pizzT/', '_v2_RR1', 'pizz'),
    ('Percussion/Timpani/Timpani', '_v4_rr1', 'perc'), ('Percussion/Tamb1-Hit', '_v2_rr1', 'perc'), ('Percussion/Sleighbells_Hit', '_rr1', 'perc'),
    ('Percussion/cymbal-crash1_mf', '_rr1', 'perc'), ('Percussion/susCymb1-cresc-Short', '', 'perc'), ('Percussion/Cowbell1_Hit_v4', '_rr1', 'perc'),
]


def tree(repo):
    with urllib.request.urlopen(TREE.format(repo), timeout=60) as r:
        return [x['path'] for x in json.load(r)['tree']]


jobs = [(f'{RAW}sonic-pi-net/sonic-pi/dev/etc/samples/{n}.flac', f'pi/{n}.flac') for n in PI]
for p in tree('Robj1925/free-sfx-library'):
    for key, folder in LAVENDER.items():
        if 'sounds/lavender-cc0-sounds/' in p and key in p and p.endswith(('.ogg', '.wav')):
            jobs.append((f'{RAW}Robj1925/free-sfx-library/HEAD/{urllib.parse.quote(p)}', f"{folder}/{os.path.basename(p).replace(' ', '_')}"))
for p in tree('sgossner/VSCO-2-CE'):
    for part, tag, folder in VSCO:
        if part in p and tag in p and p.endswith('.wav') and '/temp/' not in p:
            jobs.append((f'{RAW}sgossner/VSCO-2-CE/master/{urllib.parse.quote(p)}', f'{folder}/{os.path.basename(p)}'))


def get(job):
    url, name = job
    path = os.path.join(OUT, name)
    if os.path.exists(path):
        return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data = urllib.request.urlopen(url, timeout=60).read()
    with open(path, 'wb') as f:
        f.write(data)


with cf.ThreadPoolExecutor(8) as pool:
    list(pool.map(get, jobs))
print(f'{len(jobs)} recordings in {OUT}')
