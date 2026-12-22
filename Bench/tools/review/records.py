#!/usr/bin/env python3
"""Were the test programs' own records in RAM disturbed? A check of every log that reports a miss.

`romreads` and the build-up's checker keep their counts and miss records in the RAM under test and print them at the
end (Bench/ALLIANCE-RAM.md, *The records themselves*). The same misses are reported several ways, so a damaged count
or record shows as a disagreement. Run from anywhere, with AC6502-BIOS beside this repository:

    python3 Bench/tools/review/records.py            the totals, and every run that disagrees
    python3 Bench/tools/review/records.py --all      every run

For each romreads run: the last progress line, the sum of the page counts and the total must agree; the records must
number the total (400 at most), and by page must match the page counts; the running count must never fall. Then each
record's three bytes are looked up in the BIOS image that fits them best (the versions share most of these pages): the
third read must be the ROM's byte at that address, the A13-flipped read the ROM's byte at that one, and a wrong read the
ROM's byte at the same offset on a page one or two bits away, which is what a misread page byte gives.
For each checker run: the totals, the sections' counts and the records must agree, and the program's own sum at the
end is counted by seed and by the pads the run used (K, the Kernal's, or A, all), which set what it should be.
"""
import collections, glob, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPOS = os.path.normpath(os.path.join(HERE, '..', '..', '..', '..'))
SHOW_ALL = '--all' in sys.argv
WHAT = {'third': 'third read right', 'again': 'third read a miss too', 'flip': 'A13-flipped read right',
        'cmp': 'first read right (the second missed)', 'one': 'first read one page bit off',
        'two': 'first read two page bits off', 'odd': 'first read unexplained'}


def text(path):
    return open(path, errors='replace').read().replace('\r', '\n')


def bios_images():
    repo = os.path.join(REPOS, 'AC6502-BIOS')
    out = {}
    for tag in subprocess.run(['git', '-C', repo, 'tag'], capture_output=True, text=True).stdout.split():
        r = subprocess.run(['git', '-C', repo, 'show', tag + ':BIOS.bin'], capture_output=True)
        if r.returncode == 0 and len(r.stdout) == 32768:
            out[tag] = r.stdout
    return out


def astray(rom, page, y, value):
    """How many wrong bits in the page byte, 1 or 2, explain this value; 0 if neither does."""
    bits = [1 << b for b in range(7)]
    if any(value == rom(page ^ b, y) for b in bits if page ^ b >= 0xA0): return 1
    if any(value == rom(page ^ b ^ c, y) for b in bits for c in bits if b < c and page ^ b ^ c >= 0xA0): return 2
    return 0


def romreads(images):
    totals = collections.Counter()
    print('romreads runs\n')
    paths = []
    for repo in ('AC6502-ACE', 'AC6502-KIM', 'AC6502-VCS', 'AC6502-COB'):
        paths += sorted(glob.glob(os.path.join(REPOS, repo, 'Bench', 'logs', '**', '*.txt'), recursive=True))
    for path in paths:
        t = text(path)
        if 'ROM (ZP),Y READ-TWICE' not in t:
            continue
        T = re.findall(r'^T ([0-9A-F]{4})$', t, re.M)
        P = [(int(a, 16), int(b, 16)) for a, b in re.findall(r'^P ([0-9A-F]{4}) ([0-9A-F]{4})$', t, re.M)]
        C = {int(p, 16): int(n, 16) for p, n in re.findall(r'^C ([0-9A-F]{2}) ([0-9A-F]{4})$', t, re.M)}
        R = [tuple(int(x, 16) for x in r) for r in re.findall(r'^R (..) (..) (..) (..) (..)$', t, re.M)]
        name = os.path.relpath(path, REPOS)
        if len(T) != 1 or t.count('ROM (ZP),Y READ-TWICE') != 1:
            totals['not a single finished run'] += 1
            print('  skipped, not a single finished run: ' + name)
            continue
        total, bad = int(T[0], 16), []
        if P and P[-1][1] != total: bad.append(f'last progress {P[-1][1]}, total {total}')
        if any(b[1] < a[1] for a, b in zip(P, P[1:])): bad.append('the running count fell')
        if sum(C.values()) != total: bad.append(f'page counts add to {sum(C.values())}, total {total}')
        if len(R) != min(total, 400): bad.append(f'{len(R)} records, total {total}')
        per = collections.Counter(r[0] for r in R)
        if total <= 400 and dict(per) != C: bad.append('records by page do not match the page counts')
        if any(p not in C for p in per): bad.append('a record on a page with no count')
        totals['runs'] += 1
        totals['runs with misses'] += total > 0
        totals['misses'] += total
        fit = ''
        if R:
            def score(img):
                rom = lambda p, y: img[(p << 8 | y) - 0x8000]
                s = collections.Counter()
                for p, y, first, third, flip in R:
                    right = rom(p, y)
                    s['third'] += third == right
                    s['again'] += third != right and astray(rom, p, y, third) > 0
                    s['flip'] += flip == rom(p ^ 0x20, y)
                    if first == right: s['cmp'] += 1
                    elif astray(rom, p, y, first) == 1: s['one'] += 1
                    elif astray(rom, p, y, first) == 2: s['two'] += 1
                    else: s['odd'] += 1
                return s
            tag, s = max(((k, score(v)) for k, v in images.items()), key=lambda kv: kv[1]['third'] + kv[1]['flip'])
            n = len(R)
            totals['records'] += n
            for k, what in WHAT.items(): totals[what] += s[k]
            fit = f'{tag}: ' + ', '.join(f'{what} {s[k]}' for k, what in WHAT.items() if s[k])
            if s['third'] + s['again'] < n or s['flip'] < n or s['odd']: bad.append(fit)
        if bad or SHOW_ALL:
            totals['runs that disagree'] += bool(bad)
            print(f'  {total:5d}  {name}\n         ' + ('; '.join(bad) or 'agrees; ' + fit))
    print('\n  ' + '\n  '.join(f'{k}: {v}' for k, v in totals.items()) + '\n')


def checker():
    totals = collections.Counter()
    print("The build-up checker's runs\n")
    for path in sorted(glob.glob(os.path.join(REPOS, 'AC6502-ACE', 'Bench', 'logs', '2026-11-24-buildup', 'step*', 'raw.txt'))):
        t = text(path)
        name = os.path.basename(os.path.dirname(path))
        T = re.findall(r'^T ([0-9A-F]{8})~', t, re.M)
        if not T:
            totals['runs that stopped early'] += 1
            continue
        total, bad = int(T[0], 16), []
        C = {int(s, 16): int(n, 16) for s, n in re.findall(r'^C ([0-9A-F]{2}) [0-9A-F]{8} ([0-9A-F]{8}) ', t, re.M)}
        R = re.findall(r'^R ([0-9A-F]{2}) ', t, re.M)
        P = [int(b, 16) for b in re.findall(r'^P [0-9A-F]{4} ([0-9A-F]{8})', t, re.M)]
        K = [re.findall(e, t, re.M) for e in (r'^K1 ([0-9A-F]{4})', r'^S ([0-9A-F]{4})', r'^M .* ([AK])~')]
        if sum(C.values()) != total: bad.append(f'section counts add to {sum(C.values())}, total {total}')
        if len(R) != min(total, 400): bad.append(f'{len(R)} records, total {total}')
        if P and P[-1] != total: bad.append(f'last progress {P[-1]}, total {total}')
        totals['finished runs'] += 1
        totals['misses'] += total
        totals[f'seed {K[1][0] if K[1] else "?"}, pads {K[2][0] if K[2] else "?"}, own sum at the end {K[0][0] if K[0] else "not received"}'] += 1
        if bad or SHOW_ALL:
            totals['runs that disagree'] += bool(bad)
            print(f'  {total:5d}  {name}: ' + ('; '.join(bad) or 'agrees'))
    print('\n  ' + '\n  '.join(f'{k}: {v}' for k, v in totals.items()))


romreads(bios_images())
checker()
